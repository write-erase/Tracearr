import { afterEach, describe, expect, it, vi } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';
import sensible from '@fastify/sensible';

vi.mock('../../jobs/versionCheckQueue.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../jobs/versionCheckQueue.js')>()),
  getBuildInfo: vi.fn(() => ({ forkVersion: '2.3.1-r1', upstreamVersion: '2.3.1' })),
  getCachedLatestForkRelease: vi.fn().mockResolvedValue(null),
  getCurrentVersion: vi.fn(),
  getCurrentTag: vi.fn(),
  getCurrentCommit: vi.fn(),
  getBuildDate: vi.fn(),
  getCachedLatestVersion: vi.fn(),
  forceVersionCheck: vi.fn(),
}));

import {
  getBuildInfo,
  getCurrentVersion,
  getCurrentTag,
  getCurrentCommit,
  getBuildDate,
  getCachedLatestVersion,
  getCachedLatestForkRelease,
} from '../../jobs/versionCheckQueue.js';
import { versionRoutes } from '../version.js';
import { permissionGuard } from '../../lib/scope.js';

async function buildTestApp(): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });
  await app.register(sensible);
  app.decorate('authenticate', async () => {});
  app.decorate('requirePermission', permissionGuard(app));
  await app.register(versionRoutes, { prefix: '/version' });
  return app;
}

describe('version routes', () => {
  let app: FastifyInstance;

  afterEach(async () => {
    await app?.close();
    vi.clearAllMocks();
  });

  it('drops cached upgrade warnings for versions already installed', async () => {
    vi.mocked(getCurrentVersion).mockReturnValue('2.3.1');
    vi.mocked(getCurrentTag).mockReturnValue('v2.3.1');
    vi.mocked(getCurrentCommit).mockReturnValue(null);
    vi.mocked(getBuildDate).mockReturnValue(null);
    vi.mocked(getCachedLatestVersion).mockResolvedValue({
      version: '2.4.0',
      tag: 'v2.4.0',
      releaseUrl: 'https://example.test/releases/v2.4.0',
      publishedAt: '2026-01-01T00:00:00.000Z',
      checkedAt: '2026-01-01T00:00:00.000Z',
      isPrerelease: false,
      releaseName: null,
      releaseNotes: null,
      upgradeWarnings: [
        { version: '2.3.0', text: 'already installed' },
        { version: '2.4.0', text: 'still pending' },
      ],
    });

    const upstream = await getCachedLatestVersion();
    if (!upstream) throw new Error('Missing release fixture');
    vi.mocked(getCachedLatestForkRelease).mockResolvedValue({
      ...upstream,
      version: '2.4.0-r1',
      tag: 'v2.4.0-r1',
      upstreamVersion: '2.4.0',
      forkRevision: 1,
      forkVersion: '2.4.0-r1',
    });

    app = await buildTestApp();
    const response = await app.inject({ method: 'GET', url: '/version' });

    expect(response.statusCode).toBe(200);
    expect(response.json().fork.latest.upgradeWarnings).toEqual([
      { version: '2.4.0', text: 'still pending' },
    ]);
    expect(response.json().recommended.kind).toBe('fork-update');
    expect(response.json().upstream.latest.upgradeWarnings).toEqual([
      { version: '2.4.0', text: 'still pending' },
    ]);
  });

  it('never tells a dev image that an upstream release is newer', async () => {
    vi.mocked(getBuildInfo).mockReturnValueOnce({
      forkVersion: '3.3.3-d1',
      upstreamVersion: '3.3.3',
    } as ReturnType<typeof getBuildInfo>);
    // A dev image reports a build timestamp, which reads as 0.0.0 next to a release
    vi.mocked(getCurrentVersion).mockReturnValue('v20261219145000');
    vi.mocked(getCurrentTag).mockReturnValue('supervised-dev');
    vi.mocked(getCurrentCommit).mockReturnValue(null);
    vi.mocked(getBuildDate).mockReturnValue(null);
    vi.mocked(getCachedLatestVersion).mockResolvedValue({
      version: '3.3.3',
      tag: 'v3.3.3',
      releaseUrl: 'https://example.test/releases/v3.3.3',
      publishedAt: '2026-12-15T00:00:00.000Z',
      checkedAt: '2026-12-15T00:00:00.000Z',
      isPrerelease: false,
      releaseName: null,
      releaseNotes: null,
      upgradeWarnings: [],
    });
    vi.mocked(getCachedLatestForkRelease).mockResolvedValue(null);

    app = await buildTestApp();
    const body = (await app.inject({ method: 'GET', url: '/version' })).json();

    expect(body.upstream.updateAvailable).toBe(false);
    expect(body.recommended).toEqual({ kind: 'none' });
  });
});
