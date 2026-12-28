/**
 * Database client and connection pool
 */

import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { sql } from 'drizzle-orm';
import pg from 'pg';
import { KEEP_ALIVE } from './connection.js';
import * as schema from './schema.js';

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is required');
}

// Set by the connection budget service; survives recreatePool()
let poolMaxOverride: number | null = null;

/**
 * Vitest forks can evaluate application modules before their setupFiles run.
 * Resolve the per-worker test database here, at pool creation time, so those
 * early imports cannot bind the app client to the shared base database. A test
 * that points DATABASE_URL at a database of its own (the restore tests) keeps it.
 */
function resolveDatabaseUrl(): string {
  const baseUrl = process.env.DATABASE_URL!;
  const runToken = process.env.TRACEARR_TEST_RUN_TOKEN;
  const poolId = Number(process.env.VITEST_POOL_ID);

  if (baseUrl !== process.env.TEST_DATABASE_URL) return baseUrl;
  if (!runToken || !/^[a-z0-9]+$/.test(runToken) || !Number.isInteger(poolId) || poolId < 1) {
    return baseUrl;
  }

  const url = new URL(baseUrl);
  url.pathname = `/tracearr_test_r${runToken}_w${poolId}`;
  return url.toString();
}

function createPool(): pg.Pool {
  const p = new Pool({
    connectionString: resolveDatabaseUrl(),
    ...KEEP_ALIVE,
    max: poolMaxOverride ?? (Number(process.env.DATABASE_POOL_MAX) || 50),
    // A fresh backend loads every sessions chunk's indexes before it can plan, ~0.1-0.5 s
    // on a long history, so the steady-state pair stays open and only bursts above it close.
    min: 2,
    idleTimeoutMillis: 20000, // Close idle connections after 20s
    connectionTimeoutMillis: 5000, // Max wait to acquire a connection from the pool (not running query timeout)
    maxUses: 7500, // Max queries per connection before refresh (prevents memory leaks)
    allowExitOnIdle: false, // Keep pool alive during idle periods
    // Disable JIT — counterproductive for OLTP queries against TimescaleDB hypertables.
    // Custom plans only: under auto, the 6th run of a named statement builds a generic plan that
    // cannot exclude hypertable chunks at plan time (628 ms spike, 47 MB backend vs 2.4 MB).
    options: '-c jit=off -c plan_cache_mode=force_custom_plan',
  });

  // The pool listens on idle connections only. One that is lost between two statements of a
  // transaction would end the process; the next statement rejects to its caller either way.
  p.on('connect', (client) => {
    client.on('error', (err) => {
      console.error('[DB Connection Error]', err.message);
    });
  });
  // Without this the pool passes on what its idle connections report, with the same result
  p.on('error', () => undefined);

  return p;
}

/**
 * Dedicated non-pooled client for sessions the pool can't hand out (advisory
 * locks, ALTER EXTENSION, migrations). Always carries an error listener: a
 * severed connection (postgres crash/restart) emits 'error' on an idle client,
 * and an unhandled 'error' event kills the process. A query in flight when the
 * connection drops rejects to its caller instead, listener or not.
 * `context` names the owner in the log line.
 */
export function createRawPgClient(context: string): pg.Client {
  const client = new pg.Client({ connectionString: resolveDatabaseUrl(), ...KEEP_ALIVE });
  client.on('error', (err) => {
    console.error(`[DB Client Error] (${context})`, err.message);
  });
  return client;
}

let pool = createPool();
// Exported as `let` so recreatePool() can reassign it. ESM live bindings ensure
// all modules importing `db` automatically see the new instance after reassignment.
export let db: NodePgDatabase<typeof schema> = drizzle(pool, { schema });

/** Transaction handle, or the plain client when there is no surrounding transaction. */
export type Executor = Parameters<Parameters<typeof db.transaction>[0]>[0] | typeof db;

/**
 * Resize the live pool. pg-pool reads options.max on every acquire;
 * connections above a lowered cap drain through idleTimeoutMillis.
 */
export function setPoolMax(max: number): void {
  poolMaxOverride = max;
  pool.options.max = max;
}

export function getPoolMax(): number {
  return pool.options.max ?? 0;
}

/**
 * Destroy the current pool and create a fresh one.
 * Used after ALTER EXTENSION updates so new connections pick up the updated extension,
 * and during restore to re-establish connections after DB replacement.
 *
 * Safe to call even if the pool was already closed via closeDatabase().
 */
export async function recreatePool(): Promise<void> {
  try {
    await pool.end();
  } catch {
    // Pool may already be closed (e.g. closeDatabase() was called first)
  }
  pool = createPool();
  db = drizzle(pool, { schema });
}

export async function closeDatabase(): Promise<void> {
  await pool.end();
}

export async function checkDatabaseConnection(): Promise<boolean> {
  let client: pg.PoolClient | null = null;
  try {
    client = await pool.connect();
    await client.query('SELECT 1');
    return true;
  } catch (err) {
    const code = (err as { code?: string }).code;
    const message = err instanceof Error ? err.message : String(err);
    console.error('[DB Connect Error]', code ? `${code} ${message}` : message);
    return false;
  } finally {
    if (client) {
      client.release();
    }
  }
}

export interface MigrationFolders {
  upstream: string;
  fork: string;
}

export const FORK_MIGRATIONS_SCHEMA = 'tracearr_fork';
export const FORK_MIGRATIONS_TABLE = '__drizzle_migrations';

/**
 * Before the fork ledger existed, this Dispatcharr migration lived in the
 * upstream Drizzle ledger. Its timestamp is newer than upstream's media
 * migration, so leaving it there causes Drizzle to skip the CREATE TABLE
 * migration on upgrades from the old fork.
 */
const LEGACY_DISPATCHARR_MAIN_LEDGER_MIGRATION = {
  createdAt: 1_784_448_000_000,
  hash: '5bfdbcde0cfc9cf1fb3865ede5d15eed65270be8e486d03a309365fcb8bb4534',
} as const;

type MigrationLedgerExecutor = Pick<NodePgDatabase<typeof schema>, 'execute'>;

/**
 * Remove the one stale legacy-fork cursor which otherwise hides upstream's
 * media migrations. The overlay re-applies its schema idempotently in its own
 * ledger after upstream migrations complete.
 */
export async function repairLegacyForkMigrationLedger(
  migrationDb: MigrationLedgerExecutor = db
): Promise<boolean> {
  const ledger = await migrationDb.execute(sql<{ ledger: string | null }>`
    SELECT to_regclass('drizzle.__drizzle_migrations') AS ledger
  `);

  if (!(ledger.rows as Array<{ ledger: string | null }>)[0]?.ledger) return false;

  const repaired = await migrationDb.execute(sql<{ repaired: boolean }>`
    WITH removed AS (
      DELETE FROM drizzle.__drizzle_migrations
      WHERE created_at = ${LEGACY_DISPATCHARR_MAIN_LEDGER_MIGRATION.createdAt}
        AND hash = ${LEGACY_DISPATCHARR_MAIN_LEDGER_MIGRATION.hash}
        AND to_regclass('public.media') IS NULL
      RETURNING 1
    )
    SELECT EXISTS (SELECT 1 FROM removed) AS repaired
  `);

  return (repaired.rows as Array<{ repaired: boolean }>)[0]?.repaired ?? false;
}

/**
 * Apply the upstream Tracearr history and the fork-owned Dispatcharr overlay.
 *
 * The ledgers must remain separate: Drizzle decides whether to run a migration
 * from the latest timestamp in one ledger, while the upstream and fork
 * histories evolve independently.
 */
export async function runMigrations(folders: MigrationFolders): Promise<void> {
  if (await repairLegacyForkMigrationLedger()) {
    console.info(
      '[Database] Removed the stale pre-fork-ledger Dispatcharr migration cursor before upstream migrations.'
    );
  }
  await migrate(db, { migrationsFolder: folders.upstream });
  await migrate(db, {
    migrationsFolder: folders.fork,
    migrationsSchema: FORK_MIGRATIONS_SCHEMA,
    migrationsTable: FORK_MIGRATIONS_TABLE,
  });
}
