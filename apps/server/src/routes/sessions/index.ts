/**
 * Session routes - Query historical and active sessions
 *
 * Activity history is grouped by reference_id to show unique "plays" rather than
 * individual session records. Multiple pause/resume cycles for the same content
 * are aggregated into a single row with combined duration.
 */

import type { FastifyPluginAsync } from 'fastify';
import { and, eq, isNull, sql } from 'drizzle-orm';
import {
  sessionQuerySchema,
  historyQuerySchema,
  historyAggregatesQuerySchema,
  filterOptionsQuerySchema,
  sessionIdParamSchema,
  sessionDetailQuerySchema,
  serverIdFilterSchema,
  terminateSessionBodySchema,
  CACHE_TTL,
  REDIS_KEYS,
  type ActiveSession,
  type HistorySessionResponse,
  type HistoryAggregates,
  type ChannelsDvrScheduleResponse,
  type ChannelsDvrStreamEntry,
  type DispatcharrOverviewResponse,
  DEFAULT_DISK_ALERT_PERCENT,
} from '@tracearr/shared';
import { db } from '../../db/client.js';
import { servers, sessions } from '../../db/schema.js';
import {
  baseSessionConditions,
  historyMediaTypeDefault,
  readSessionRow,
  readSessionRows,
  sessionRowsWhere,
} from '../../db/sessions/index.js';
import { hasServerAccess, resolveServerIds } from '../../utils/serverFiltering.js';
import { terminateSession } from '../../services/termination.js';
import { getCacheService } from '../../services/cache.js';
import { ChannelsDvrClient } from '../../services/mediaServer/channelsDvr/client.js';
import { DispatcharrClient } from '../../services/mediaServer/dispatcharr/client.js';
import { getActiveAutomations } from '../../jobs/poller/database.js';
import { readCurrentProfiles, serversHaveProfiles } from '../../services/profiles.js';
import {
  assertInScope,
  memberCacheSegment,
  seesServerActivity,
  viewScope,
} from '../../lib/scope.js';
import { fetchHistoryAggregates } from './aggregates.js';
import { fetchPlayOfSession, fetchSessionDetailRow, mapSessionDetail } from './detail.js';
import { emptyFilterOptions, queryFilterOptions } from './filterOptions.js';
import {
  buildCacheFingerprint,
  buildHistoryFilterConditions,
  countPlays,
  fetchHistoryPage,
  fetchSessionPage,
  parseHistoryCursor,
} from './history.js';
import { mapHistoryRows } from './historyRow.js';

/** How long cleared recording issues are kept: past the day Recently Recorded covers (fork). */
const CLEARED_ISSUES_TTL_SECONDS = 2 * 24 * 60 * 60;

export const sessionRoutes: FastifyPluginAsync = async (app) => {
  const readSessions = { preHandler: [app.requirePermission('sessions', 'read')] };
  const readHistory = { preHandler: [app.requirePermission('history', 'read')] };
  const terminateSessions = { preHandler: [app.requirePermission('sessions', 'terminate')] };
  /**
   * GET /sessions - Query historical sessions with pagination and filters
   *
   * Sessions are grouped by reference_id to show unique "plays". Multiple
   * pause/resume cycles for the same content appear as one row with:
   * - Aggregated duration (total watch time)
   * - First session's start time
   * - Last session's stop time
   * - Segment count (how many pause/resume cycles)
   */
  app.get('/', readSessions, async (request, reply) => {
    const query = sessionQuerySchema.safeParse(request.query);
    if (!query.success) {
      return reply.badRequest('Invalid query parameters');
    }

    const { page, pageSize, serverUserId, serverId, state, mediaType, startDate, endDate } =
      query.data;

    const authUser = request.user;
    const offset = (page - 1) * pageSize;

    const conditions = baseSessionConditions({
      authUser,
      serverId,
      scope: request.scope,
      startDate,
      endDate,
    });
    if (!conditions) {
      return { data: [], page, pageSize, total: 0, totalPages: 0 };
    }
    if (serverUserId) conditions.push(sql`s.server_user_id = ${serverUserId}`);
    if (state) conditions.push(sql`s.state = ${state}`);
    conditions.push(mediaType ? sql`s.media_type = ${mediaType}` : historyMediaTypeDefault());

    const sessionData = await mapHistoryRows(
      await fetchSessionPage(conditions, {
        startDate,
        endDate,
        pageSize,
        offset,
        hasProfiles: await serversHaveProfiles(
          resolveServerIds(authUser, serverId, undefined, { strict: false })
        ),
      })
    );

    const total = await countPlays(conditions);

    return {
      data: sessionData,
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    };
  });

  /**
   * GET /sessions/history - Query history with cursor-based pagination and advanced filters
   *
   * Supports comprehensive filtering for the History page:
   * - Title search (ILIKE on mediaTitle and grandparentTitle)
   * - Device/client filters (platform, product, device, playerName)
   * - Network/location filters (ipAddress, geoCountry, geoCity, geoRegion)
   * - Stream quality (isTranscode)
   * - Status filters (watched, excludeShortSessions)
   * - Cursor-based pagination for efficient infinite scroll
   */
  app.get('/history', readHistory, async (request, reply) => {
    const query = historyQuerySchema.safeParse(request.query);
    if (!query.success) {
      return reply.badRequest('Invalid query parameters');
    }

    const { cursor, pageSize, orderBy, orderDir } = query.data;

    const authUser = request.user;

    // Build WHERE conditions using shared helper
    const filterResult = buildHistoryFilterConditions(query.data, authUser, request.scope);
    if (!filterResult) {
      // No server access - return empty result
      return { data: [], hasMore: false } satisfies HistorySessionResponse;
    }
    const { conditions } = filterResult;

    const pageCursor = cursor ? parseHistoryCursor(cursor, orderBy) : null;
    if (pageCursor === undefined) return reply.badRequest('Invalid cursor');

    const rows = await fetchHistoryPage({
      conditions,
      orderBy,
      orderDir,
      pageSize,
      cursor: pageCursor,
      startDate: query.data.startDate,
      endDate: query.data.endDate,
      hasProfiles: await serversHaveProfiles(
        resolveServerIds(authUser, query.data.serverId, query.data.serverIds, { strict: false })
      ),
    });

    const firstRow = rows[0];
    const hasMore = firstRow ? Number(firstRow.page_candidate_count) > pageSize : false;

    if (rows.length === 0) {
      return { data: [], hasMore: false } satisfies HistorySessionResponse;
    }

    const sessionData = await mapHistoryRows(rows);

    // Generate next cursor
    const lastSession = sessionData[sessionData.length - 1];
    const lastRow = rows[rows.length - 1];
    const nextCursor =
      hasMore && lastSession
        ? [
            `${new Date(lastSession.lastStartedAt).getTime()}`,
            lastSession.id,
            ...(orderBy === 'startedAt'
              ? []
              : [Buffer.from(JSON.stringify(lastRow?.sort_key ?? null)).toString('hex')]),
          ].join('_')
        : undefined;

    const response: HistorySessionResponse = {
      // Cast through unknown since we're serializing dates to ISO strings for the wire format
      data: sessionData as unknown as HistorySessionResponse['data'],
      nextCursor,
      hasMore,
    };

    return response;
  });

  /**
   * GET /sessions/history/aggregates - Get aggregate stats for filtered history
   *
   * Returns only aggregate statistics (total plays, watch time, unique users/content)
   * without the actual session data. This endpoint is called separately from /history
   * so that sorting changes don't trigger a refetch of these stats (since aggregates
   * are not affected by sort order).
   */
  app.get('/history/aggregates', readHistory, async (request, reply) => {
    const query = historyAggregatesQuerySchema.safeParse(request.query);
    if (!query.success) {
      return reply.badRequest('Invalid query parameters');
    }

    const authUser = request.user;
    const scope = await viewScope(request);

    // Build WHERE clause using shared helper (also enforces server access via resolveServerIds)
    const filterResult = buildHistoryFilterConditions(query.data, authUser, scope);
    if (!filterResult) {
      // No server access - return empty result
      const emptyAggregates: HistoryAggregates = {
        totalWatchTimeMs: 0,
        listenTimeMs: 0,
        playCount: 0,
        uniqueUsers: 0,
        uniqueContent: 0,
      };
      return emptyAggregates;
    }
    const { whereClause } = filterResult;

    const resolvedIds = resolveServerIds(authUser, query.data.serverId, query.data.serverIds, {
      strict: false,
    });
    const cacheKey = `${REDIS_KEYS.HISTORY_AGGREGATES(
      buildCacheFingerprint({ ...query.data, scope, resolvedIds })
    )}${memberCacheSegment(scope)}`;
    const cached = await app.redis.get(cacheKey);
    if (cached) return JSON.parse(cached) as HistoryAggregates;

    const aggregates = await fetchHistoryAggregates(whereClause, resolvedIds);

    await app.redis.setex(cacheKey, CACHE_TTL.HISTORY_AGGREGATES, JSON.stringify(aggregates));
    return aggregates;
  });

  /**
   * GET /sessions/filter-options - Get available filter values for dropdowns
   *
   * Returns distinct values for platforms, products, devices, countries, cities,
   * users, and optionally servers to populate filter dropdowns.
   *
   * Query params:
   * - serverId: Filter by specific server
   * - startDate: Filter by start date (ISO 8601)
   * - endDate: Filter by end date, exclusive (ISO 8601)
   * - includeAllCountries: When true, returns all countries with hasSessions indicator
   *                        (for rules builder). When false/omitted, returns only
   *                        countries with sessions (for history page).
   */
  app.get('/filter-options', readHistory, async (request, reply) => {
    const query = filterOptionsQuerySchema.safeParse(request.query);
    if (!query.success) {
      return reply.badRequest('Invalid query parameters');
    }

    const {
      serverId,
      serverIds: rawServerIds,
      startDate,
      endDate,
      includeAllCountries,
    } = query.data;

    const authUser = request.user;

    // Resolve effective server IDs (handles owner bypass + access intersection)
    const resolvedIds = resolveServerIds(authUser, serverId, rawServerIds, { strict: false });
    if (resolvedIds?.length === 0) {
      return emptyFilterOptions(includeAllCountries);
    }

    // Check cache
    const cacheService = getCacheService();
    const filterScopeHash = buildCacheFingerprint({
      userId: authUser.userId,
      resolvedIds: resolvedIds ? resolvedIds.toSorted() : null,
      startDate,
      endDate,
      includeAllCountries,
    });
    if (cacheService) {
      const cached = await cacheService.getFilterOptions(authUser.userId, filterScopeHash);
      if (cached) {
        return JSON.parse(cached);
      }
    }

    const response = await queryFilterOptions({
      resolvedIds,
      scope: request.scope,
      accessibleServerIds: authUser.serverIds,
      startDate,
      endDate,
      includeAllCountries,
    });

    if (cacheService) {
      void cacheService.setFilterOptions(
        authUser.userId,
        filterScopeHash,
        JSON.stringify(response)
      );
    }

    return response;
  });

  /**
   * GET /sessions/active - Get currently active streams from cache
   */
  /**
   * GET /sessions/recordings - Channels DVR recordings in progress, recordings starting
   * in the next day, tuner usage, disk space and recordings finished in the last day
   *
   * Recordings are not viewing sessions: they are read live from each Channels DVR
   * server the user can see and never enter the session pipeline, history or stats.
   * A server that cannot be reached is skipped.
   */
  app.get('/recordings', readSessions, async (request): Promise<ChannelsDvrScheduleResponse> => {
    const authUser = request.user;
    const channelsServers = await db
      .select({ id: servers.id, name: servers.name, url: servers.url })
      .from(servers)
      .where(and(eq(servers.type, 'channels_dvr'), isNull(servers.historicalAt)));

    const visible = channelsServers.filter((server) => hasServerAccess(authUser, server.id));
    // The disk pill warns where the highest enabled disk alert on that server would.
    const diskAlerts = (await getActiveAutomations().catch(() => [])).flatMap((rule) =>
      rule.triggers
        .filter((node) => node.enabled && node.type === 'dvr.disk_low')
        .map((node) => ({
          serverId: rule.serverId ?? null,
          percent: node.type === 'dvr.disk_low' ? node.params.percent : 0,
        }))
    );
    const warnPercentFor = (serverId: string): number => {
      const percents = diskAlerts
        .filter((alert) => alert.serverId === null || alert.serverId === serverId)
        .map((alert) => alert.percent);
      return percents.length > 0 ? Math.max(...percents) : DEFAULT_DISK_ALERT_PERCENT;
    };
    // Streaming Now names each client and times each stream from Tracearr's own sessions (fork)
    const activeSessions =
      visible.length > 0
        ? await (getCacheService()?.getAllActiveSessions() ?? Promise.resolve([])).catch(() => [])
        : [];
    const perServer = await Promise.all(
      visible.map(async (server) => {
        try {
          const client = new ChannelsDvrClient({ url: server.url, token: '' });
          const schedule = await client.getSchedule();
          const sessionsByKey = new Map(
            activeSessions
              .filter((session) => session.serverId === server.id)
              .map((session) => [session.sessionKey, session])
          );
          const tag = { serverId: server.id, serverName: server.name };
          // Recordings whose issues an owner or admin cleared (fork); Redis down clears none
          const cleared = new Set(
            await app.redis
              .smembers(REDIS_KEYS.CHANNELS_DVR_CLEARED_ISSUES(server.id))
              .catch(() => [] as string[])
          );
          return {
            recordings: schedule.recordings.map((recording) => ({ ...recording, ...tag })),
            upcoming: schedule.upcoming.map((job) => ({ ...job, ...tag })),
            tuners: schedule.tuners ? [{ ...schedule.tuners, ...tag }] : [],
            recent: schedule.recent.map((file) => ({
              ...file,
              ...tag,
              issuesCleared: cleared.has(file.fileId),
            })),
            disks: schedule.disk
              ? [{ ...schedule.disk, ...tag, warnPercent: warnPercentFor(server.id) }]
              : [],
            streams: schedule.streams.map((stream): ChannelsDvrStreamEntry => {
              const sessions = stream.viewers.map((viewer) => sessionsByKey.get(viewer.key));
              const starts = sessions
                .map((session) => (session ? new Date(session.startedAt).getTime() : NaN))
                .filter(Number.isFinite);
              return {
                ...tag,
                channelNumber: stream.channelNumber,
                channelTitle: stream.channelTitle,
                thumbPath: stream.thumbPath,
                sourceName: stream.sourceName,
                recording: stream.recording,
                startedAt: starts.length > 0 ? new Date(Math.min(...starts)).toISOString() : null,
                viewers: stream.viewers.map(
                  (viewer, index) => sessions[index]?.playerName ?? viewer.name
                ),
              };
            }),
          };
        } catch (err) {
          app.log.debug({ serverId: server.id, err }, 'Channels DVR recordings unavailable');
          return { recordings: [], upcoming: [], tuners: [], disks: [], recent: [], streams: [] };
        }
      })
    );
    return {
      data: perServer.flatMap((s) => s.recordings),
      upcoming: perServer
        .flatMap((s) => s.upcoming)
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
      tuners: perServer.flatMap((s) => s.tuners),
      disks: perServer.flatMap((s) => s.disks),
      recent: perServer.flatMap((s) => s.recent).sort((a, b) => b.endedAt.localeCompare(a.endedAt)),
      streams: perServer.flatMap((s) => s.streams),
    };
  });

  /**
   * GET /sessions/dispatcharr-overview - the Dispatcharr dashboard card (fork): each M3U
   * account's refresh state and provider connections in use, each guide source's refresh
   * state, and what's streaming now with who is watching, read live from every Dispatcharr server the user can see. A server that cannot be
   * reached is left out. Its version comes with the server list, like Channels DVR's.
   */
  app.get(
    '/dispatcharr-overview',
    readSessions,
    async (request): Promise<DispatcharrOverviewResponse> => {
      const authUser = request.user;
      const dispatcharrServers = await db
        .select({
          id: servers.id,
          name: servers.name,
          url: servers.url,
          token: servers.token,
        })
        .from(servers)
        .where(and(eq(servers.type, 'dispatcharr'), isNull(servers.historicalAt)));

      const visible = dispatcharrServers.filter((server) => hasServerAccess(authUser, server.id));
      const perServer = await Promise.all(
        visible.map(async (server) => {
          try {
            const client = new DispatcharrClient({ url: server.url, token: server.token });
            const overview = await client.getOverview();
            return [{ serverId: server.id, serverName: server.name, ...overview }];
          } catch (err) {
            app.log.debug({ serverId: server.id, err }, 'Dispatcharr overview unavailable');
            return [];
          }
        })
      );
      return { data: perServer.flat() };
    }
  );

  /**
   * POST /sessions/dispatcharr-recordings/stop and /cancel (fork) - stop a Dispatcharr DVR
   * recording in progress (what was recorded is kept) or cancel a scheduled one, as Dispatcharr's
   * own buttons do. Body: { serverId, recordingId }. Same permission as terminating a stream.
   */
  for (const action of ['stop', 'cancel'] as const) {
    app.post(`/dispatcharr-recordings/${action}`, terminateSessions, async (request, reply) => {
      const body = request.body as { serverId?: unknown; recordingId?: unknown } | undefined;
      const serverId = typeof body?.serverId === 'string' ? body.serverId : '';
      const recordingId = typeof body?.recordingId === 'number' ? body.recordingId : NaN;
      if (!serverId || !Number.isInteger(recordingId) || recordingId <= 0) {
        return reply.badRequest('serverId and a Dispatcharr recordingId are required');
      }
      if (!hasServerAccess(request.user, serverId)) {
        return reply.forbidden('You do not have access to this server');
      }
      const [server] = await db
        .select({
          url: servers.url,
          token: servers.token,
          type: servers.type,
          historicalAt: servers.historicalAt,
        })
        .from(servers)
        .where(eq(servers.id, serverId))
        .limit(1);
      if (!server || server.type !== 'dispatcharr' || server.historicalAt) {
        return reply.notFound('Dispatcharr server not found');
      }
      try {
        const client = new DispatcharrClient({ url: server.url, token: server.token });
        await (action === 'stop'
          ? client.stopRecording(recordingId)
          : client.cancelRecording(recordingId));
      } catch (err) {
        app.log.warn({ serverId, recordingId, err }, `Failed to ${action} Dispatcharr recording`);
        return reply.code(502).send({
          success: false,
          error: err instanceof Error ? err.message : `Failed to ${action} the recording`,
        });
      }
      app.log.info(
        { serverId, recordingId, userId: request.user.userId },
        action === 'stop' ? 'Stopped Dispatcharr recording' : 'Cancelled Dispatcharr recording'
      );
      return { success: true };
    });
  }

  /**
   * POST /sessions/recordings/stop - stop a Channels DVR recording in progress
   * Body: { serverId, jobId }. Same permission as terminating a stream. The partial
   * recording stays in the Channels DVR library.
   */
  app.post('/recordings/stop', terminateSessions, async (request, reply) => {
    const body = request.body as { serverId?: unknown; jobId?: unknown } | undefined;
    const serverId = typeof body?.serverId === 'string' ? body.serverId : '';
    const jobId = typeof body?.jobId === 'string' ? body.jobId : '';
    if (!serverId || !/^\d{9,11}-[\w.-]+$/.test(jobId)) {
      return reply.badRequest('serverId and a Channels DVR jobId are required');
    }
    if (!hasServerAccess(request.user, serverId)) {
      return reply.forbidden('You do not have access to this server');
    }
    const [server] = await db
      .select({ url: servers.url, type: servers.type, historicalAt: servers.historicalAt })
      .from(servers)
      .where(eq(servers.id, serverId))
      .limit(1);
    if (!server || server.type !== 'channels_dvr' || server.historicalAt) {
      return reply.notFound('Channels DVR server not found');
    }
    try {
      await new ChannelsDvrClient({ url: server.url, token: '' }).stopRecording(jobId);
    } catch (err) {
      app.log.warn({ serverId, jobId, err }, 'Failed to stop Channels DVR recording');
      return reply.code(502).send({
        success: false,
        error: err instanceof Error ? err.message : 'Failed to stop the recording',
      });
    }
    app.log.info(
      { serverId, jobId, userId: request.user.userId },
      'Stopped Channels DVR recording'
    );
    return { success: true };
  });

  /**
   * POST /sessions/recordings/clear-issues - stop flagging recent recordings' issues (fork)
   * Body: { serverId, fileIds }. The recordings stay in Recently Recorded without their badges,
   * for everyone. Same permission as stopping a recording. Kept two days, past the one-day list.
   */
  app.post('/recordings/clear-issues', terminateSessions, async (request, reply) => {
    const body = request.body as { serverId?: unknown; fileIds?: unknown } | undefined;
    const serverId = typeof body?.serverId === 'string' ? body.serverId : '';
    const fileIds = Array.isArray(body?.fileIds) ? body.fileIds : [];
    if (
      !serverId ||
      fileIds.length === 0 ||
      fileIds.length > 100 ||
      !fileIds.every((id) => typeof id === 'string' && /^[\w.-]{1,64}$/.test(id))
    ) {
      return reply.badRequest('serverId and 1 to 100 Channels DVR file ids are required');
    }
    if (!hasServerAccess(request.user, serverId)) {
      return reply.forbidden('You do not have access to this server');
    }
    const [server] = await db
      .select({ type: servers.type, historicalAt: servers.historicalAt })
      .from(servers)
      .where(eq(servers.id, serverId))
      .limit(1);
    if (!server || server.type !== 'channels_dvr' || server.historicalAt) {
      return reply.notFound('Channels DVR server not found');
    }
    const key = REDIS_KEYS.CHANNELS_DVR_CLEARED_ISSUES(serverId);
    await app.redis
      .multi()
      .sadd(key, ...(fileIds as string[]))
      .expire(key, CLEARED_ISSUES_TTL_SECONDS)
      .exec();
    app.log.info(
      { serverId, fileIds, userId: request.user.userId },
      'Cleared Channels DVR recording issues'
    );
    return { success: true };
  });

  /**
   * POST /sessions/recordings/skip - skip one queued airing a series pass scheduled, or undo it
   * Body: { serverId, jobId, skipped }. The pass keeps recording the rest. Same permission as
   * stopping a recording.
   */
  app.post('/recordings/skip', terminateSessions, async (request, reply) => {
    const body = request.body as
      { serverId?: unknown; jobId?: unknown; skipped?: unknown } | undefined;
    const serverId = typeof body?.serverId === 'string' ? body.serverId : '';
    const jobId = typeof body?.jobId === 'string' ? body.jobId : '';
    if (!serverId || !/^\d{9,11}-[\w.-]+$/.test(jobId) || typeof body?.skipped !== 'boolean') {
      return reply.badRequest('serverId, a Channels DVR jobId and skipped are required');
    }
    const skipped = body.skipped;
    if (!hasServerAccess(request.user, serverId)) {
      return reply.forbidden('You do not have access to this server');
    }
    const [server] = await db
      .select({ url: servers.url, type: servers.type, historicalAt: servers.historicalAt })
      .from(servers)
      .where(eq(servers.id, serverId))
      .limit(1);
    if (!server || server.type !== 'channels_dvr' || server.historicalAt) {
      return reply.notFound('Channels DVR server not found');
    }
    try {
      await new ChannelsDvrClient({ url: server.url, token: '' }).setRecordingSkipped(
        jobId,
        skipped
      );
    } catch (err) {
      app.log.warn({ serverId, jobId, skipped, err }, 'Failed to skip Channels DVR recording');
      return reply.code(502).send({
        success: false,
        error: err instanceof Error ? err.message : 'Failed to change the recording',
      });
    }
    app.log.info(
      { serverId, jobId, skipped, userId: request.user.userId },
      skipped ? 'Skipped Channels DVR recording' : 'Unskipped Channels DVR recording'
    );
    return { success: true };
  });

  app.get('/active', readSessions, async (request, _reply) => {
    const authUser = request.user;

    // Parse optional server filter (supports both legacy serverId and serverIds[])
    const query = serverIdFilterSchema.safeParse(request.query);
    const { serverId: legacyServerId, serverIds: rawServerIds } = query.success
      ? query.data
      : { serverId: undefined, serverIds: undefined };
    const resolvedIds = resolveServerIds(authUser, legacyServerId, rawServerIds, { strict: false });

    // Get active sessions from atomic SET-based cache
    const cacheService = getCacheService();
    let activeSessions: ActiveSession[] = [];

    if (cacheService) {
      activeSessions = await cacheService.getAllActiveSessions();
    }

    // Filter by resolved server IDs
    if (resolvedIds !== undefined) {
      const idSet = new Set(resolvedIds);
      activeSessions = activeSessions.filter((s) => idSet.has(s.serverId));
    }
    // else: owner with no filter, keep all

    const scope = await viewScope(request);
    if (scope === 'all') return { data: activeSessions };
    const own = new Set(scope.serverUserIds);
    const mine = activeSessions.filter((s) => own.has(s.serverUserId));
    // The count is a member's view of others; an owner asking for self wants only their streams.
    if (request.scope === 'all' || !(await seesServerActivity(request.scope))) {
      return { data: mine };
    }
    return { data: mine, othersActive: activeSessions.length - mine.length };
  });

  /**
   * GET /sessions/:id - Get detailed info for a specific session, with the totals and segments of
   * the play it belongs to
   */
  app.get('/:id', readSessions, async (request, reply) => {
    const params = sessionIdParamSchema.safeParse(request.params);
    if (!params.success) {
      return reply.badRequest('Invalid session ID');
    }
    const detailQuery = sessionDetailQuerySchema.safeParse(request.query);
    if (!detailQuery.success) {
      return reply.badRequest('Invalid query parameters');
    }

    const { id } = params.data;
    const authUser = request.user;

    // Try cache first for active sessions
    const cached = await app.redis.get(REDIS_KEYS.SESSION_BY_ID(id));
    if (cached) {
      try {
        const activeSession = JSON.parse(cached) as ActiveSession;
        // Verify access (owners can see all servers)
        if (
          hasServerAccess(authUser, activeSession.serverId) &&
          assertInScope(request.scope, activeSession.serverUserId)
        ) {
          // Return ActiveSession directly - both types now use nested user/server
          return activeSession;
        }
      } catch {
        // Fall through to DB
      }
    }

    const row = await fetchSessionDetailRow(id, detailQuery.data.startedAt);
    // Out of scope answers exactly like a missing id, so a member cannot probe for others' rows.
    if (!row || !assertInScope(request.scope, row.serverUserId)) {
      return reply.notFound('Session not found');
    }

    // Verify access (owners can see all servers)
    if (!hasServerAccess(authUser, row.serverId)) {
      return reply.forbidden('You do not have access to this session');
    }

    const [play, profiles] = await Promise.all([
      fetchPlayOfSession(row),
      readCurrentProfiles(db, [row.profileId]),
    ]);
    if (!play) {
      return reply.notFound('Session not found');
    }
    return mapSessionDetail(row, play, profiles);
  });

  /**
   * POST /sessions/:id/terminate - Terminate a playback session
   *
   * Requires admin access. Sends a stop command to the media server
   * and logs the termination for auditing.
   */
  app.post('/:id/terminate', terminateSessions, async (request, reply) => {
    const params = sessionIdParamSchema.safeParse(request.params);
    if (!params.success) {
      return reply.badRequest('Invalid session ID');
    }

    const body = terminateSessionBodySchema.safeParse(request.body);
    if (!body.success) {
      return reply.badRequest('Invalid request body');
    }

    const { id } = params.data;
    const { reason } = body.data;
    const authUser = request.user;

    // Verify the session exists and user has access to its server; a live one is in the cache

    const cached = await getCacheService()?.getSessionById(id);

    const sessionData = await readSessionRow(id, cached?.startedAt, (where) =>
      db

        .select({
          id: sessions.id,

          serverId: sessions.serverId,

          serverUserId: sessions.serverUserId,

          state: sessions.state,

          startedAt: sessions.startedAt,
        })

        .from(sessions)

        .where(where)

        .limit(1)

        .then((rows) => rows[0])
    );
    if (!sessionData) {
      return reply.notFound('Session not found');
    }

    if (!hasServerAccess(authUser, sessionData.serverId)) {
      return reply.forbidden('You do not have access to this server');
    }

    // Check if session is already stopped
    if (sessionData.state === 'stopped') {
      return reply.conflict('Session has already ended');
    }

    // Attempt termination
    const result = await terminateSession({
      sessionId: id,
      trigger: 'manual',
      triggeredByUserId: authUser.userId,
      reason,
      sessionStartedAt: sessionData.startedAt,
    });

    if (result.outcome === 'server_historical') {
      return reply.conflict('Resume this server to end its streams');
    }

    if (result.outcome === 'not_local') {
      return reply.badRequest(
        result.error ??
          'Tracearr can only stop Channels DVR streams on devices within your local network.'
      );
    }

    if (!result.success) {
      app.log.error(
        { sessionId: id, error: result.error, terminationLogId: result.terminationLogId },
        'Failed to terminate session'
      );
      return reply.code(500).send({
        success: false,
        error: result.error,
        terminationLogId: result.terminationLogId,
      });
    }

    return {
      success: true,
      terminationLogId: result.terminationLogId,
      message: 'Stream termination command sent successfully',
    };
  });

  /**
   * DELETE /sessions/bulk - Bulk delete historical sessions
   * Owner-only. Accepts array of session IDs.
   */
  app.delete('/bulk', { preHandler: [app.requireOwner] }, async (request, reply) => {
    const authUser = request.user;

    const body = request.body as { ids: string[] };

    if (!body.ids || !Array.isArray(body.ids) || body.ids.length === 0) {
      return reply.badRequest('ids array is required');
    }

    const sessionDetails = await readSessionRows(body.ids, (where) =>
      db
        .select({ id: sessions.id, serverId: sessions.serverId, startedAt: sessions.startedAt })
        .from(sessions)
        .where(where)
    );

    const accessibleRows = sessionDetails.filter((s) => hasServerAccess(authUser, s.serverId));

    if (accessibleRows.length === 0) {
      return { success: true, deleted: 0 };
    }

    await db.delete(sessions).where(sessionRowsWhere(accessibleRows));

    return { success: true, deleted: accessibleRows.length };
  });
};
