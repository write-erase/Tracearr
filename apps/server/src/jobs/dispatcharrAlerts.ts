/**
 * Dispatcharr alerts (fork): once a minute on the leader, while an automation listens, read each
 * Dispatcharr server's M3U accounts and the streams using them, and report an account that has
 * every provider connection in use.
 *
 * - dispatcharr.provider_full: an account's connections in use reach its limit (the sum of its
 *   active profiles' Max Streams), counted the way the dashboard card counts them. Accounts with
 *   no limit are left out. Reported again only after the account has had a free connection and
 *   30 minutes have passed since the last report, so a stream stopping and starting at the limit
 *   doesn't send one alert after another.
 *
 * State lives in memory and is dropped while nothing listens, so an alert turned on while an
 * account is already full reports it on its first check; a restart while one is full reports it
 * once more.
 */

import type { ServerType } from '@tracearr/shared';
import {
  dispatchDispatcharrProviderFull,
  serverListens,
} from '../services/automations/events/producers.js';
import type { EvaluationServer } from '../services/automations/events/types.js';
import { liveServers } from '../services/liveServers.js';
import { DispatcharrClient } from '../services/mediaServer/dispatcharr/client.js';
import type { DispatcharrProviderSubject } from '../services/notifications/events.js';
import { createLogger } from '../utils/logger.js';
import { startPeriodic, type PeriodicTimers } from '../utils/periodic.js';

const logger = createLogger('DispatcharrAlerts');

const CHECK_INTERVAL_MS = 60_000;
const INITIAL_DELAY_MS = 25_000;
/** An account that fills again this soon after its last report isn't reported again. */
const REPEAT_AFTER_MS = 30 * 60_000;

export interface AccountAlertState {
  /** Full at the last check */
  full: boolean;
  /** When it was last reported; 0 when never */
  alertedAt: number;
}

/** Per server, per M3U account id */
const states = new Map<string, Map<number, AccountAlertState>>();
let timers: PeriodicTimers | null = null;

export function _resetDispatcharrAlertStateForTests(): void {
  states.clear();
}

/**
 * The accounts that just filled and are due a report, updating the state. An account is full
 * when its connections in use reach its limit; one with no limit, or whose count is unknown,
 * never is.
 */
export function newlyFullAccounts(
  state: Map<number, AccountAlertState>,
  providers: {
    id: number;
    name: string;
    inUse: number | null;
    maxStreams: number | null;
  }[],
  now: number = Date.now()
): DispatcharrProviderSubject[] {
  const due: DispatcharrProviderSubject[] = [];
  const seen = new Set<number>();
  for (const provider of providers) {
    seen.add(provider.id);
    const limit = provider.maxStreams;
    const full = limit !== null && limit > 0 && provider.inUse !== null && provider.inUse >= limit;
    const previous = state.get(provider.id) ?? { full: false, alertedAt: 0 };
    if (full && !previous.full && now - previous.alertedAt >= REPEAT_AFTER_MS) {
      due.push({ id: provider.id, name: provider.name, inUse: provider.inUse ?? 0, limit });
      state.set(provider.id, { full, alertedAt: now });
    } else {
      state.set(provider.id, { full, alertedAt: previous.alertedAt });
    }
  }
  // Accounts that were removed or turned off are forgotten.
  for (const id of state.keys()) {
    if (!seen.has(id)) state.delete(id);
  }
  return due;
}

async function checkServer(
  server: EvaluationServer & { url: string; token: string }
): Promise<void> {
  if (!(await serverListens('dispatcharr.provider_full', server.id))) {
    states.delete(server.id);
    return;
  }
  const client = new DispatcharrClient({ url: server.url, token: server.token });
  const providers = await client.getProviderUsage();
  const state = states.getOrInsertComputed(server.id, () => new Map());
  const evaluationServer: EvaluationServer = {
    id: server.id,
    name: server.name,
    type: server.type,
  };
  for (const provider of newlyFullAccounts(state, providers)) {
    logger.info(
      `${server.name}: M3U account ${provider.name} full (${provider.inUse} of ${provider.limit})`
    );
    await dispatchDispatcharrProviderFull(evaluationServer, provider);
  }
}

export async function runDispatcharrAlertCheck(): Promise<void> {
  try {
    const rows = (await liveServers()).filter((row) => row.type === 'dispatcharr');
    for (const server of rows) {
      // One server being unreachable leaves the rest to run; server.down covers reachability.
      try {
        await checkServer({
          id: server.id,
          name: server.name,
          type: server.type as ServerType,
          url: server.url,
          token: server.token,
        });
      } catch (error) {
        logger.debug(`${server.name}: alert check failed`, { error });
      }
    }
    // Forget servers that were removed.
    const live = new Set(rows.map((row) => row.id));
    for (const id of states.keys()) {
      if (!live.has(id)) states.delete(id);
    }
  } catch (error) {
    logger.error('Check failed', { error });
  }
}

export function startDispatcharrAlertMonitor(): void {
  if (timers) return;
  timers = startPeriodic(INITIAL_DELAY_MS, CHECK_INTERVAL_MS, runDispatcharrAlertCheck);
  logger.info('Monitor started (every 60s)');
}

export function stopDispatcharrAlertMonitor(): void {
  timers?.stop();
  timers = null;
}
