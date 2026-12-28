import { fetchJson } from '../../../utils/http.js';
import { createHash } from 'node:crypto';
import {
  NOT_NEEDED,
  type DownloadSourceDescription,
  type IMediaServerClient,
  type NotNeeded,
  type MediaLibrary,
  type MediaLibraryItem,
  type MediaServerConfig,
  type MediaSession,
  type MediaUser,
} from '../types.js';
import {
  type DispatcharrResolvedOutputProfile,
  normalizeDispatcharrChannel,
  parseCatchupProgrammesResponse,
  parseCatchupStatsResponse,
  parseSessionsFromCatchupStats,
  parseSessionsFromVodStats,
  parseChannelClients,
  parseVodStatsResponse,
  parseSessionsFromChannels,
  parseStatusResponse,
  parseUsersResponse,
  type DispatcharrChannelStatus,
  type DispatcharrCatchupProgramme,
  type DispatcharrCatchupStatsResponse,
  type DispatcharrVodStatsResponse,
  type NormalizedDispatcharrChannel,
} from './parser.js';
import type {
  DispatcharrEpgSource,
  DispatcharrProviderUsage,
  DispatcharrRecordingEntry,
  DispatcharrStreamEntry,
} from '@tracearr/shared';
import {
  buildStreams,
  countProfileConnections,
  dispatcharrLogoPath,
  parseEpgSources,
  parseProviders,
  parseRecordingChannel,
  providerNamesByProfile,
  splitRecordings,
  withChannel,
} from './overview.js';
import { dispatcharrVersion } from '../../../utils/serverVersions.js';

export type DispatcharrTokenMode = 'jwt' | 'api-key' | 'credentials' | 'none';

interface DispatcharrCredentials {
  username: string;
  password: string;
}

interface DispatcharrCredentialAuthCache {
  accessToken: string;
  refreshToken: string | null;
  expiresAtMs: number;
}

const CREDENTIALS_TOKEN_PREFIX = 'dispatcharr-credentials:';
const TOKEN_REFRESH_SKEW_MS = 30_000;
const DEFAULT_ACCESS_TOKEN_TTL_MS = 5 * 60 * 1000;
const OUTPUT_PROFILE_CACHE_TTL_MS = 60_000;
const M3U_PROVIDER_CACHE_TTL_MS = 60_000;

// Dispatcharr's by-uuids and current-programs lookups fail the whole request (HTTP 500) when
// any id is not a UUID. A single stream previewed in Dispatcharr reports a 64-character stream
// hash as its channel_id, so only UUIDs are sent; such a stream just goes without a logo or
// program title (fork).
const CHANNEL_UUID = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

export function channelUuidsOnly(ids: string[]): string[] {
  return [...new Set(ids.map((id) => id.trim()).filter((id) => CHANNEL_UUID.test(id)))];
}

interface DispatcharrM3uProviderCache {
  expiresAtMs: number;
  namesByProfileId: Map<number, string>;
}

interface DispatcharrOutputProfileApiRecord {
  id?: unknown;
  name?: unknown;
  command?: unknown;
  parameters?: unknown;
  is_active?: unknown;
}

function isJwtLike(token: string): boolean {
  return token.split('.').length === 3;
}

function detectTokenMode(token: string): DispatcharrTokenMode {
  const trimmed = token.trim();
  if (!trimmed) return 'none';
  if (trimmed.startsWith(CREDENTIALS_TOKEN_PREFIX)) return 'credentials';
  if (trimmed.toLowerCase().startsWith('bearer ') || isJwtLike(trimmed)) return 'jwt';
  return 'api-key';
}

function decodeJwtExpiration(token: string): number | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const payloadPart = parts[1];
  if (!payloadPart) return null;
  try {
    const payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8')) as {
      exp?: unknown;
    };
    const expSeconds =
      typeof payload.exp === 'number'
        ? payload.exp
        : typeof payload.exp === 'string'
          ? Number(payload.exp)
          : NaN;
    if (!Number.isFinite(expSeconds) || expSeconds <= 0) return null;
    return expSeconds * 1000;
  } catch {
    return null;
  }
}

export class DispatcharrClient implements IMediaServerClient {
  public readonly serverType = 'dispatcharr' as const;

  private static credentialCache = new Map<string, DispatcharrCredentialAuthCache>();
  private static credentialRequestsInFlight = new Map<
    string,
    Promise<DispatcharrCredentialAuthCache>
  >();
  private static outputProfileCache = new Map<
    string,
    { expiresAtMs: number; profilesById: Map<number, DispatcharrResolvedOutputProfile> }
  >();
  private static m3uProviderCache = new Map<string, DispatcharrM3uProviderCache>();
  private static m3uProviderRequestsInFlight = new Map<string, Promise<boolean>>();
  /** Channel lookups that failed and were logged, per server (fork): logged once until one succeeds */
  private static failedChannelLookups = new Set<string>();
  private observedM3uProviderRequest?: Promise<boolean>;

  private readonly baseUrl: string;
  private readonly token: string;
  private readonly credentials: DispatcharrCredentials | null;
  private readonly ignoreAnonymousStreams: boolean;

  constructor(config: MediaServerConfig) {
    this.baseUrl = config.url.replace(/\/$/, '');
    this.token = config.token.trim();
    this.credentials = DispatcharrClient.decodeCredentialToken(this.token);
    this.ignoreAnonymousStreams = config.ignoreAnonymousStreams !== false;
  }

  static encodeCredentialToken(username: string, password: string): string {
    const payload = JSON.stringify({ username, password });
    return `${CREDENTIALS_TOKEN_PREFIX}${Buffer.from(payload, 'utf8').toString('base64url')}`;
  }

  static isCredentialToken(token: string): boolean {
    return token.trim().startsWith(CREDENTIALS_TOKEN_PREFIX);
  }

  private static decodeCredentialToken(token: string): DispatcharrCredentials | null {
    const trimmed = token.trim();
    if (!trimmed.startsWith(CREDENTIALS_TOKEN_PREFIX)) return null;
    const payload = trimmed.slice(CREDENTIALS_TOKEN_PREFIX.length);
    if (!payload) return null;
    try {
      const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
        username?: unknown;
        password?: unknown;
      };
      const username = typeof decoded.username === 'string' ? decoded.username.trim() : '';
      const password = typeof decoded.password === 'string' ? decoded.password : '';
      if (!username || !password) return null;
      return { username, password };
    } catch {
      return null;
    }
  }

  getTokenMode(): DispatcharrTokenMode {
    return detectTokenMode(this.token);
  }

  async getWebSocketToken(): Promise<string | null> {
    switch (this.getTokenMode()) {
      case 'jwt':
        return this.token.toLowerCase().startsWith('bearer ')
          ? this.token.slice(7).trim() || null
          : this.token;
      case 'credentials':
        return this.getCredentialAccessToken();
      default:
        return null;
    }
  }

  async getSessions(): Promise<MediaSession[]> {
    const [statusResult, vodStatsResult, catchupStatsResult, userByIdResult] =
      await Promise.allSettled([
        this.getStatusSnapshot(),
        this.getVodStatsSnapshot(),
        this.getCatchupStatsSnapshot(),
        this.getUserMap(),
      ]);

    if (statusResult.status === 'rejected') {
      throw statusResult.reason;
    }
    if (userByIdResult.status === 'rejected') {
      throw userByIdResult.reason;
    }

    const liveSessionsPromise = this.buildSessionsFromStatusSnapshot(
      statusResult.value,
      userByIdResult.value
    );
    const vodSessionsPromise =
      vodStatsResult.status === 'fulfilled'
        ? this.buildSessionsFromVodStatsSnapshot(vodStatsResult.value, userByIdResult.value).catch(
            (error: unknown) => {
              this.warnVodStatsFailure(error);
              return [];
            }
          )
        : Promise.resolve(this.warnAndSkipVodSessions(vodStatsResult.reason));
    const catchupSessionsPromise =
      catchupStatsResult.status === 'fulfilled'
        ? this.buildSessionsFromCatchupStatsSnapshot(
            catchupStatsResult.value,
            userByIdResult.value
          ).catch((error: unknown) => {
            this.warnCatchupStatsFailure(error);
            return [];
          })
        : Promise.resolve(this.warnAndSkipCatchupSessions(catchupStatsResult.reason));

    const [liveSessions, vodSessions, catchupSessions] = await Promise.all([
      liveSessionsPromise,
      vodSessionsPromise,
      catchupSessionsPromise,
    ]);
    return [...liveSessions, ...vodSessions, ...catchupSessions];
  }

  private warnAndSkipVodSessions(error: unknown): MediaSession[] {
    this.warnVodStatsFailure(error);
    return [];
  }

  private warnVodStatsFailure(error: unknown): void {
    console.warn(
      `Failed to fetch Dispatcharr VOD stats from ${this.baseUrl}; continuing with live sessions only`,
      error
    );
  }

  private warnAndSkipCatchupSessions(error: unknown): MediaSession[] {
    this.warnCatchupStatsFailure(error);
    return [];
  }

  private warnCatchupStatsFailure(error: unknown): void {
    console.warn(
      `Failed to fetch Dispatcharr catch-up stats from ${this.baseUrl}; continuing without catch-up sessions`,
      error
    );
  }

  async buildSessionsFromStatusSnapshot(
    status: DispatcharrChannelStatus[],
    userById?: Map<string, MediaUser>
  ): Promise<MediaSession[]> {
    const normalizedChannels = await this.buildNormalizedChannelsFromStatus(status);
    const outputProfilesById = await this.getResolvedOutputProfilesForChannels(normalizedChannels);
    const resolvedUserMap = userById ?? (await this.getUserMap());
    const [logoPathByChannelId, currentProgramByChannelId] = await Promise.all([
      this.getLogoPathByChannelId(normalizedChannels.map((channel) => channel.channelId)),
      this.getCurrentProgramByChannelId(normalizedChannels.map((channel) => channel.channelId)),
    ]);

    for (const channel of normalizedChannels) {
      channel.currentProgramTitle = currentProgramByChannelId.get(channel.channelId);
    }

    return this.buildSessionsFromNormalizedChannels(
      normalizedChannels,
      resolvedUserMap,
      logoPathByChannelId,
      outputProfilesById
    );
  }

  async buildNormalizedChannelsFromStatus(
    status: DispatcharrChannelStatus[],
    detailChannels?: DispatcharrChannelStatus[]
  ): Promise<NormalizedDispatcharrChannel[]> {
    const channelById = new Map(
      status
        .map((channel) => {
          const channelId = String(channel.channel_id ?? '').trim();
          return channelId ? [channelId, channel] : null;
        })
        .filter((entry): entry is [string, DispatcharrChannelStatus] => entry !== null)
    );

    const details =
      detailChannels ??
      (await this.getActiveChannelDetails(
        status.filter(
          (channel) =>
            Number(channel.client_count ?? 0) > 0 || parseChannelClients(channel).length > 0
        )
      ));

    const channels = details.flatMap((detailChannel) => {
      const channelId = String(detailChannel.channel_id ?? '').trim();
      if (!channelId) return [];
      const baseChannel = channelById.get(channelId) ?? detailChannel;
      const normalized = normalizeDispatcharrChannel(baseChannel, detailChannel);
      return normalized ? [normalized] : [];
    });
    this.enrichLiveProviderNames(channels);
    return channels;
  }

  /** Apply cached account names immediately; optional metadata never holds up a snapshot. */
  enrichLiveProviderNames(channels: NormalizedDispatcharrChannel[], onRefresh?: () => void): void {
    const cacheKey = createHash('sha256').update(`${this.baseUrl}\0${this.token}`).digest('hex');
    const cached = DispatcharrClient.m3uProviderCache.get(cacheKey);
    for (const channel of channels) {
      channel.m3uProviderName = channel.m3uProfileId
        ? cached?.namesByProfileId.get(channel.m3uProfileId)
        : undefined;
    }
    if (!channels.some((channel) => channel.m3uProfileId && channel.clients.length > 0)) return;
    if (cached && cached.expiresAtMs > Date.now()) return;

    let request = DispatcharrClient.m3uProviderRequestsInFlight.get(cacheKey);
    if (!request) {
      request = this.refreshM3uProviderNames(cacheKey).finally(() => {
        DispatcharrClient.m3uProviderRequestsInFlight.delete(cacheKey);
      });
      DispatcharrClient.m3uProviderRequestsInFlight.set(cacheKey, request);
    }
    if (onRefresh && this.observedM3uProviderRequest !== request) {
      this.observedM3uProviderRequest = request;
      void request.then((refreshed) => {
        if (refreshed) onRefresh();
      });
    }
  }

  private async refreshM3uProviderNames(cacheKey: string): Promise<boolean> {
    try {
      const endpoint = new URL(`${this.baseUrl}/api/m3u/accounts/`);
      let nextUrl: URL | null = endpoint;
      const visited = new Set<string>();
      const namesByProfileId = new Map<number, string>();
      while (nextUrl) {
        // Never send provider credentials to another origin/path from a pagination link.
        if (
          nextUrl.origin !== endpoint.origin ||
          nextUrl.pathname !== endpoint.pathname ||
          visited.has(nextUrl.href)
        ) {
          throw new Error('Invalid Dispatcharr M3U accounts pagination');
        }
        visited.add(nextUrl.href);
        const data: unknown = await fetchJson<unknown>(nextUrl.href, {
          headers: await this.buildHeaders(),
          service: 'dispatcharr',
          timeout: 10000,
        });
        for (const account of this.extractRecords(data)) {
          const name = this.getOptionalString(account.name);
          if (!name) continue;
          for (const profile of this.extractRecords(account.profiles)) {
            const id = this.getOptionalInteger(profile.id);
            if (id !== undefined && id > 0) namesByProfileId.set(id, name);
          }
        }
        const next =
          data && typeof data === 'object' && !Array.isArray(data) && 'next' in data
            ? data.next
            : null;
        nextUrl = typeof next === 'string' && next ? new URL(next, nextUrl) : null;
      }
      DispatcharrClient.m3uProviderCache.set(cacheKey, {
        expiresAtMs: Date.now() + M3U_PROVIDER_CACHE_TTL_MS,
        namesByProfileId,
      });
      return true;
    } catch {
      // Back off on inaccessible accounts while retaining any previously resolved names.
      const cached = DispatcharrClient.m3uProviderCache.get(cacheKey);
      DispatcharrClient.m3uProviderCache.set(cacheKey, {
        expiresAtMs: Date.now() + M3U_PROVIDER_CACHE_TTL_MS,
        namesByProfileId: cached?.namesByProfileId ?? new Map<number, string>(),
      });
      return false;
    }
  }

  buildSessionsFromNormalizedChannels(
    channels: NormalizedDispatcharrChannel[],
    userById: Map<string, MediaUser>,
    logoPathByChannelId?: Map<string, string>,
    outputProfilesById?: Map<number, DispatcharrResolvedOutputProfile>
  ): MediaSession[] {
    return parseSessionsFromChannels(channels, userById, logoPathByChannelId, {
      ignoreAnonymousStreams: this.ignoreAnonymousStreams,
      outputProfilesById,
    });
  }

  // No profiles under an account, and no requests of its own (fork)
  async getAccountProfiles(): Promise<NotNeeded> {
    return NOT_NEEDED;
  }

  async getRequests(): Promise<NotNeeded> {
    return NOT_NEEDED;
  }

  async getRequestPosterPath(): Promise<NotNeeded> {
    return NOT_NEEDED;
  }

  async getUsers(): Promise<MediaUser[]> {
    const users: MediaUser[] = [];
    let nextUrl: string | null = `${this.baseUrl}/api/accounts/users/`;

    while (nextUrl) {
      const requestUrl = nextUrl;
      const data: unknown = await fetchJson<unknown>(requestUrl, {
        headers: await this.buildHeaders(),
        service: 'dispatcharr',
        timeout: 10000,
      });
      users.push(
        ...parseUsersResponse(data, {
          ignoreAnonymousStreams: this.ignoreAnonymousStreams,
        })
      );

      const record: { next?: unknown } | null =
        data && typeof data === 'object' && !Array.isArray(data) ? data : null;
      nextUrl = typeof record?.next === 'string' && record.next ? record.next : null;
    }

    return users;
  }

  /** Every Dispatcharr user by id, Anonymous included whatever this server's setting (fork). */
  private async getAllUsersById(): Promise<Map<string, MediaUser>> {
    const unfiltered = new DispatcharrClient({
      url: this.baseUrl,
      token: this.token,
      ignoreAnonymousStreams: false,
    });
    return unfiltered.getUserMap();
  }

  async getUserMap(): Promise<Map<string, MediaUser>> {
    const users = await this.getUsers();
    return new Map(users.map((user) => [user.id, user]));
  }

  async getLibraries(): Promise<MediaLibrary[]> {
    return [];
  }

  async testConnection(): Promise<boolean> {
    try {
      await Promise.all([this.getUsers(), this.getStatusSnapshot()]);
      return true;
    } catch {
      return false;
    }
  }

  async terminateSession(sessionId: string): Promise<boolean> {
    if (sessionId.startsWith('catchup:')) {
      const rawSessionId = sessionId.slice('catchup:'.length).trim();
      if (!rawSessionId) throw new Error('Dispatcharr catch-up session id must not be empty');
      const response = await fetch(`${this.baseUrl}/proxy/catchup/stop_client/`, {
        method: 'POST',
        headers: {
          ...(await this.buildHeaders()),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ session_id: rawSessionId }),
      });

      if (!response.ok) {
        if (response.status === 404) throw new Error('Session not found (may have already ended)');
        if (response.status === 401 || response.status === 403) {
          throw new Error('Unauthorized to terminate Dispatcharr session');
        }
        throw new Error(
          `Failed to terminate Dispatcharr catch-up session: ${response.status} ${response.statusText}`
        );
      }

      return true;
    }

    const separator = sessionId.indexOf(':');
    if (separator > 0 && separator < sessionId.length - 1) {
      const channelId = sessionId.slice(0, separator);
      const clientId = sessionId.slice(separator + 1);
      const response = await fetch(
        `${this.baseUrl}/proxy/ts/stop_client/${encodeURIComponent(channelId)}`,
        {
          method: 'POST',
          headers: {
            ...(await this.buildHeaders()),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ client_id: clientId }),
        }
      );

      if (!response.ok) {
        if (response.status === 404) throw new Error('Session not found (may have already ended)');
        if (response.status === 401 || response.status === 403) {
          throw new Error('Unauthorized to terminate Dispatcharr session');
        }
        throw new Error(
          `Failed to terminate Dispatcharr session: ${response.status} ${response.statusText}`
        );
      }

      return true;
    }

    const clientId = sessionId.trim();
    if (!clientId) throw new Error('Dispatcharr session id must not be empty');
    const response = await fetch(`${this.baseUrl}/proxy/vod/stop_client/`, {
      method: 'POST',
      headers: {
        ...(await this.buildHeaders()),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ client_id: clientId }),
    });

    if (!response.ok) {
      if (response.status === 404) throw new Error('Session not found (may have already ended)');
      if (response.status === 401 || response.status === 403) {
        throw new Error('Unauthorized to terminate Dispatcharr session');
      }
      throw new Error(
        `Failed to terminate Dispatcharr session: ${response.status} ${response.statusText}`
      );
    }

    return true;
  }

  // Dispatcharr has no media library (supportsMediaLibrary is false), so the library sync never
  // calls these; they answer empty. It reports no stable server identity either.
  async getServerIdentity(): Promise<string | null> {
    return null;
  }

  /**
   * The installed version ("0.34.1") from `GET /api/core/version/`, which needs no login (fork).
   * Null when it can't be read.
   */
  async getSoftwareVersion(): Promise<string | null> {
    try {
      const data = await fetchJson<unknown>(`${this.baseUrl}/api/core/version/`, {
        headers: { Accept: 'application/json' },
        service: 'dispatcharr',
        timeout: 10000,
      });
      const { version, timestamp } = (data ?? {}) as { version?: unknown; timestamp?: unknown };
      // A dev image also reports its build time (fork): stored as 0.34.1-dev.<build time>
      return typeof version === 'string' && version.trim()
        ? dispatcharrVersion(version.trim(), timestamp)
        : null;
    } catch {
      return null;
    }
  }

  /**
   * Each active M3U account's provider connections in use and its limit (fork), for the
   * "account full" alert: the same count the dashboard card shows, from the accounts and the
   * live, VOD and catch-up streams. Throws when the accounts or the live streams can't be read,
   * since a count without the live streams would read low.
   */
  async getProviderUsage(): Promise<DispatcharrProviderUsage[]> {
    const headers = await this.buildHeaders();
    const [accounts, live, vod, catchup] = await Promise.all([
      fetchJson<unknown>(`${this.baseUrl}/api/m3u/accounts/`, {
        headers,
        service: 'dispatcharr',
        timeout: 10000,
      }),
      this.getStatusSnapshot(),
      this.getVodStatsSnapshot().catch(() => undefined),
      this.getCatchupStatsSnapshot().catch(() => undefined),
    ]);
    return parseProviders(accounts, countProfileConnections(live, vod, catchup));
  }

  /**
   * The dashboard card (fork): active M3U accounts with their refresh state and provider
   * connections in use, active guide sources, and Streaming Now. Throws when the accounts can't
   * be read.
   * Guide sources fall back to none; VOD and catch-up streams to none counted; without the
   * live streams the connections in use are unknown.
   */
  async getOverview(): Promise<{
    providers: DispatcharrProviderUsage[];
    epgSources: DispatcharrEpgSource[];
    streams: DispatcharrStreamEntry[];
    recordings: DispatcharrRecordingEntry[];
    upcoming: DispatcharrRecordingEntry[];
  }> {
    const read = async (path: string) =>
      fetchJson<unknown>(`${this.baseUrl}${path}`, {
        headers: await this.buildHeaders(),
        service: 'dispatcharr',
        timeout: 10000,
      });
    const [accounts, sources, live, vod, catchup, users, dvr] = await Promise.allSettled([
      read('/api/m3u/accounts/'),
      read('/api/epg/sources/'),
      this.getStatusSnapshot(),
      this.getVodStatsSnapshot(),
      this.getCatchupStatsSnapshot(),
      // Every user, Anonymous included: the card lists who shares each connection, whatever
      // the "ignore Anonymous streams" setting (that one is for Now Playing and history).
      this.getAllUsersById(),
      read('/api/channels/recordings/'),
    ]);
    if (accounts.status === 'rejected') throw accounts.reason;
    // Without the live streams the count would read low, so it's left unknown instead.
    const connections =
      live.status === 'fulfilled'
        ? countProfileConnections(
            live.value,
            vod.status === 'fulfilled' ? vod.value : undefined,
            catchup.status === 'fulfilled' ? catchup.value : undefined
          )
        : null;
    const liveChannels = live.status === 'fulfilled' ? live.value : [];
    const vodStats = vod.status === 'fulfilled' ? vod.value : undefined;
    const catchupStats = catchup.status === 'fulfilled' ? catchup.value : undefined;
    const schedule =
      dvr.status === 'fulfilled'
        ? splitRecordings(dvr.value, Date.now())
        : { recording: [], upcoming: [] };
    const [channels, recordingChannels] = await Promise.all([
      this.getChannelInfoByUuid(liveChannels.map((channel) => String(channel.channel_id ?? ''))),
      this.getRecordingChannels(
        [...schedule.recording, ...schedule.upcoming].map((r) => r.channelId)
      ),
    ]);
    return {
      providers: parseProviders(accounts.value, connections),
      epgSources: sources.status === 'fulfilled' ? parseEpgSources(sources.value) : [],
      streams: buildStreams(liveChannels, vodStats, catchupStats, {
        providerNames: providerNamesByProfile(accounts.value),
        userById: users.status === 'fulfilled' ? users.value : new Map<string, MediaUser>(),
        channels,
      }),
      recordings: schedule.recording.map((r) => withChannel(r, recordingChannels.get(r.channelId))),
      upcoming: schedule.upcoming.map((r) => withChannel(r, recordingChannels.get(r.channelId))),
    };
  }

  /**
   * Name, number and logo of each channel a shown recording is on (fork), one
   * `GET /api/channels/channels/<id>/` each: the recording list carries only the channel's id.
   * A channel that can't be read is left out and its recording shows without it.
   */
  private async getRecordingChannels(
    ids: (number | undefined)[]
  ): Promise<Map<number | undefined, ReturnType<typeof parseRecordingChannel>>> {
    const unique = [...new Set(ids.filter((id): id is number => id !== undefined))].slice(0, 30);
    const found = new Map<number | undefined, ReturnType<typeof parseRecordingChannel>>();
    await Promise.all(
      unique.map(async (id) => {
        try {
          const data = await fetchJson<unknown>(`${this.baseUrl}/api/channels/channels/${id}/`, {
            headers: await this.buildHeaders(),
            service: 'dispatcharr',
            timeout: 10000,
          });
          found.set(id, parseRecordingChannel(data));
        } catch {
          // The row still shows, without its channel
        }
      })
    );
    return found;
  }

  /**
   * Stop a DVR recording in progress (fork): `POST /api/channels/recordings/<id>/stop/`.
   * Dispatcharr keeps what was recorded so far.
   */
  async stopRecording(recordingId: number): Promise<void> {
    const response = await fetch(`${this.baseUrl}/api/channels/recordings/${recordingId}/stop/`, {
      method: 'POST',
      headers: { ...(await this.buildHeaders()), 'Content-Type': 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(15000),
    });
    if (response.status === 409) throw new Error('The recording has already finished');
    if (!response.ok) {
      throw new Error(`Dispatcharr refused to stop the recording (HTTP ${response.status})`);
    }
  }

  /**
   * Cancel a scheduled DVR recording (fork): `DELETE /api/channels/recordings/<id>/`, as
   * Dispatcharr's own Cancel does.
   */
  async cancelRecording(recordingId: number): Promise<void> {
    const response = await fetch(`${this.baseUrl}/api/channels/recordings/${recordingId}/`, {
      method: 'DELETE',
      headers: await this.buildHeaders(),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      throw new Error(`Dispatcharr refused to cancel the recording (HTTP ${response.status})`);
    }
  }

  /**
   * Names and logos of live channels by uuid (fork), for Streaming Now; the status list may
   * carry only the uuid. Logos come back as server-relative paths the image proxy accepts.
   * Empty on any failure: the rows fall back to what the status list says.
   */
  private async getChannelInfoByUuid(
    uuids: string[]
  ): Promise<Map<string, { name?: string; logoPath?: string }>> {
    const ids = channelUuidsOnly(uuids);
    const info = new Map<string, { name?: string; logoPath?: string }>();
    if (ids.length === 0) return info;
    try {
      const data = await fetchJson<unknown>(`${this.baseUrl}/api/channels/channels/by-uuids/`, {
        method: 'POST',
        headers: { ...(await this.buildHeaders()), 'Content-Type': 'application/json' },
        body: JSON.stringify({ uuids: ids }),
        service: 'dispatcharr',
        timeout: 10000,
      });
      for (const record of this.extractRecords(data)) {
        const uuid = this.getRecordString(record, ['uuid', 'channel_id']);
        if (!uuid) continue;
        const name = this.getOptionalString(record.name);
        const logoPath = dispatcharrLogoPath(record.logo_id) ?? undefined;
        info.set(uuid, { ...(name ? { name } : {}), ...(logoPath ? { logoPath } : {}) });
      }
      this.channelLookupSucceeded('channel names');
    } catch (error) {
      // Names and logos are extras; the rows still show
      this.channelLookupFailed('channel names', error);
    }
    return info;
  }

  /** Downloads are Plex, Jellyfin and Emby only, so there is nothing to describe. */
  async describeDownloadSource(): Promise<DownloadSourceDescription> {
    return {
      version: null,
      delivered: null,
      device: { deviceId: null, playerName: null, product: null, platform: null },
      ipAddress: null,
    };
  }

  async findExistingRatingKeys(ratingKeys: string[]): Promise<Set<string>> {
    return new Set(ratingKeys);
  }

  async getLibraryLeaves(): Promise<{ items: MediaLibraryItem[]; totalCount: number }> {
    return { items: [], totalCount: 0 };
  }

  async getLibraryItemsSince(): Promise<{
    items: MediaLibraryItem[];
    totalCount: number;
    feed: NotNeeded;
  }> {
    return { items: [], totalCount: 0, feed: NOT_NEEDED };
  }

  async countLibrary(): Promise<NotNeeded> {
    return NOT_NEEDED;
  }

  async listRatingKeys(): Promise<NotNeeded> {
    return NOT_NEEDED;
  }

  async getItemsByRatingKey(): Promise<NotNeeded> {
    return NOT_NEEDED;
  }

  async getLibraryRevision(): Promise<NotNeeded> {
    return NOT_NEEDED;
  }

  async getLibraryLeavesSince(): Promise<{ items: MediaLibraryItem[]; totalCount: number }> {
    return { items: [], totalCount: 0 };
  }

  async getLibrarySeasons(): Promise<NotNeeded> {
    return NOT_NEEDED;
  }

  async getLibrarySeasonsSince(): Promise<NotNeeded> {
    return NOT_NEEDED;
  }

  async getLibraryAlbums(): Promise<NotNeeded> {
    return NOT_NEEDED;
  }

  async getLibraryAlbumsSince(): Promise<NotNeeded> {
    return NOT_NEEDED;
  }

  async checkFilesExist(): Promise<NotNeeded> {
    return NOT_NEEDED;
  }

  async getLibraryItems(): Promise<{ items: MediaLibraryItem[]; totalCount: number }> {
    return { items: [], totalCount: 0 };
  }

  static async verifyServerAdmin(
    token: string,
    serverUrl: string
  ): Promise<{ success: true } | { success: false; code: string; message: string }> {
    const client = new DispatcharrClient({ url: serverUrl, token });
    const success = await client.testConnection();
    return success
      ? { success: true }
      : {
          success: false,
          code: 'CONNECTION_FAILED',
          message: 'Cannot connect to Dispatcharr with provided credentials',
        };
  }

  async getStatusSnapshot(): Promise<DispatcharrChannelStatus[]> {
    const data = await fetchJson<unknown>(`${this.baseUrl}/proxy/ts/status`, {
      headers: await this.buildHeaders(),
      service: 'dispatcharr',
      timeout: 10000,
    });
    return parseStatusResponse(data);
  }

  async getVodStatsSnapshot(): Promise<DispatcharrVodStatsResponse> {
    const data = await fetchJson<unknown>(`${this.baseUrl}/proxy/vod/stats/`, {
      headers: await this.buildHeaders(),
      service: 'dispatcharr',
      timeout: 10000,
    });

    return parseVodStatsResponse(data);
  }

  async getCatchupStatsSnapshot(): Promise<DispatcharrCatchupStatsResponse> {
    try {
      const data = await fetchJson<unknown>(`${this.baseUrl}/proxy/stats/`, {
        headers: await this.buildHeaders(),
        service: 'dispatcharr',
        timeout: 10000,
      });
      const record =
        data && typeof data === 'object' && !Array.isArray(data)
          ? (data as Record<string, unknown>)
          : null;
      return parseCatchupStatsResponse(record?.catchup ?? {});
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes('404')) {
        return { timeshift_sessions: [] };
      }
      throw error;
    }
  }

  async buildSessionsFromVodStatsSnapshot(
    stats: DispatcharrVodStatsResponse,
    userById?: Map<string, MediaUser>
  ): Promise<MediaSession[]> {
    const resolvedUserMap = userById ?? (await this.getUserMap());
    return parseSessionsFromVodStats(stats, resolvedUserMap, {
      ignoreAnonymousStreams: this.ignoreAnonymousStreams,
    });
  }

  async getCatchupProgrammes(
    sessions: Array<{
      session_id: string;
      channel_uuid: string;
      programme_start: string;
      position_secs?: number;
    }>
  ): Promise<Map<string, DispatcharrCatchupProgramme>> {
    if (sessions.length === 0) return new Map();

    const programmes = new Map<string, DispatcharrCatchupProgramme>();
    for (let index = 0; index < sessions.length; index += 50) {
      const chunk = sessions.slice(index, index + 50);
      try {
        const data = await fetchJson<unknown>(`${this.baseUrl}/proxy/catchup/programs/`, {
          method: 'POST',
          headers: {
            ...(await this.buildHeaders()),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ sessions: chunk }),
          service: 'dispatcharr',
          timeout: 10000,
        });
        for (const programme of parseCatchupProgrammesResponse(data)) {
          const sessionId = String(programme.session_id ?? '').trim();
          if (sessionId) programmes.set(sessionId, programme);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (message.includes('404')) return new Map();
        throw error;
      }
    }

    return programmes;
  }

  async buildSessionsFromCatchupStatsSnapshot(
    stats: DispatcharrCatchupStatsResponse,
    userById?: Map<string, MediaUser>
  ): Promise<MediaSession[]> {
    const resolvedUserMap = userById ?? (await this.getUserMap());
    const groups = Array.isArray(stats.timeshift_sessions) ? stats.timeshift_sessions : [];
    const programmeRequests = groups.flatMap((rawGroup) => {
      const group =
        rawGroup && typeof rawGroup === 'object' ? (rawGroup as Record<string, unknown>) : null;
      const sessionId = String(group?.session_id ?? '').trim();
      const channelUuid = String(group?.channel_uuid ?? '').trim();
      const programmeStart = String(group?.programme_start ?? '').trim();
      if (!sessionId || !channelUuid || !programmeStart) return [];
      return [
        { session_id: sessionId, channel_uuid: channelUuid, programme_start: programmeStart },
      ];
    });
    // Both responses use the provider session ID. Keep the lookups separate so
    // the URL's original programme cannot overwrite the programme at the playhead.
    const [programmeBySessionId, baseProgrammeBySessionId] = await Promise.all([
      this.getCatchupProgrammes(programmeRequests),
      this.getCatchupProgrammes(
        programmeRequests.map((request) => ({ ...request, position_secs: 0 }))
      ),
    ]);
    return parseSessionsFromCatchupStats(
      stats,
      resolvedUserMap,
      programmeBySessionId,
      baseProgrammeBySessionId,
      {
        ignoreAnonymousStreams: this.ignoreAnonymousStreams,
      }
    );
  }

  async getChannelStatus(channelId: string): Promise<DispatcharrChannelStatus | null> {
    if (!channelId || channelId === 'undefined') return null;
    return fetchJson<DispatcharrChannelStatus>(
      `${this.baseUrl}/proxy/ts/status/${encodeURIComponent(channelId)}`,
      {
        headers: await this.buildHeaders(),
        service: 'dispatcharr',
        timeout: 10000,
      }
    );
  }

  async getActiveChannelDetails(
    activeChannels: DispatcharrChannelStatus[]
  ): Promise<DispatcharrChannelStatus[]> {
    const detailResults = await Promise.allSettled(
      activeChannels.map((channel) => this.getChannelStatus(String(channel.channel_id)))
    );
    return detailResults.flatMap((result) =>
      result.status === 'fulfilled' && result.value ? [result.value] : []
    );
  }

  async getLogoPathByChannelId(channelIds: string[]): Promise<Map<string, string>> {
    const uniqIds = channelUuidsOnly(channelIds);
    if (uniqIds.length === 0) return new Map();

    try {
      const data = await fetchJson<unknown>(`${this.baseUrl}/api/channels/channels/by-uuids/`, {
        method: 'POST',
        headers: {
          ...(await this.buildHeaders()),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ uuids: uniqIds }),
        service: 'dispatcharr',
        timeout: 10000,
      });

      const records = this.extractRecords(data);
      const logoPathByChannelId = new Map<string, string>();
      for (const record of records) {
        const channelId = this.getRecordString(record, ['uuid', 'channel_id', 'id']);
        const logoId = this.getRecordString(record, ['logo_id', 'logoId']);
        if (!channelId || !logoId) continue;
        logoPathByChannelId.set(
          channelId,
          `${this.baseUrl}/api/channels/logos/${encodeURIComponent(logoId)}/cache/`
        );
      }
      this.channelLookupSucceeded('channel logos');
      return logoPathByChannelId;
    } catch (error) {
      this.channelLookupFailed('channel logos', error);
      return new Map();
    }
  }

  async getCurrentProgramByChannelId(channelIds: string[]): Promise<Map<string, string>> {
    const uniqIds = channelUuidsOnly(channelIds);
    if (uniqIds.length === 0) return new Map();

    try {
      const data = await fetchJson<unknown>(`${this.baseUrl}/api/epg/current-programs/`, {
        method: 'POST',
        headers: {
          ...(await this.buildHeaders()),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ channel_uuids: uniqIds }),
        service: 'dispatcharr',
        timeout: 10000,
      });

      const records = this.extractRecords(data);
      const map = new Map<string, string>();
      for (const record of records) {
        const channelId = this.getRecordString(record, ['channel_id', 'channel_uuid', 'uuid']);
        const title = this.getRecordString(record, ['title', 'program_title', 'name']);
        if (!channelId || !title) continue;
        map.set(channelId, title);
      }
      this.channelLookupSucceeded('current programs');
      return map;
    } catch (error) {
      this.channelLookupFailed('current programs', error);
      return new Map();
    }
  }

  /**
   * Log a failed channel lookup once per server (fork). These run on every poll, so a lookup
   * that keeps failing is logged the first time only, and again after it has worked once.
   */
  private channelLookupFailed(lookup: string, error: unknown): void {
    const key = `${this.baseUrl}|${lookup}`;
    if (DispatcharrClient.failedChannelLookups.has(key)) return;
    DispatcharrClient.failedChannelLookups.add(key);
    console.warn(
      `Failed to fetch Dispatcharr ${lookup} from ${this.baseUrl}; streams show without them`,
      error
    );
  }

  private channelLookupSucceeded(lookup: string): void {
    DispatcharrClient.failedChannelLookups.delete(`${this.baseUrl}|${lookup}`);
  }

  private async getResolvedOutputProfilesForChannels(
    channels: NormalizedDispatcharrChannel[]
  ): Promise<Map<number, DispatcharrResolvedOutputProfile>> {
    for (const channel of channels) {
      for (const client of channel.clients) {
        const profileId =
          typeof client.output_profile_id === 'number'
            ? Math.round(client.output_profile_id)
            : typeof client.output_profile_id === 'string' && client.output_profile_id.trim() !== ''
              ? Math.round(Number(client.output_profile_id))
              : NaN;
        if (Number.isFinite(profileId) && profileId > 0) {
          return this.getOutputProfilesById();
        }
      }
    }

    return new Map();
  }

  private async getOutputProfilesById(): Promise<Map<number, DispatcharrResolvedOutputProfile>> {
    const cached = DispatcharrClient.outputProfileCache.get(this.baseUrl);
    if (cached && cached.expiresAtMs > Date.now()) {
      return cached.profilesById;
    }

    try {
      const data = await fetchJson<unknown>(`${this.baseUrl}/api/core/outputprofiles/`, {
        headers: await this.buildHeaders(),
        service: 'dispatcharr',
        timeout: 10000,
      });
      const profilesById = new Map<number, DispatcharrResolvedOutputProfile>();
      for (const record of this.extractRecords(data)) {
        const resolved = this.resolveOutputProfile(record);
        if (resolved) profilesById.set(resolved.id, resolved);
      }
      DispatcharrClient.outputProfileCache.set(this.baseUrl, {
        expiresAtMs: Date.now() + OUTPUT_PROFILE_CACHE_TTL_MS,
        profilesById,
      });
      return profilesById;
    } catch {
      return new Map();
    }
  }

  private resolveOutputProfile(
    raw: Record<string, unknown>
  ): DispatcharrResolvedOutputProfile | null {
    const profile = raw as DispatcharrOutputProfileApiRecord;
    const id = this.getOptionalInteger(profile.id);
    if (id === undefined || id <= 0) return null;

    const name = this.getOptionalString(profile.name);
    const command = this.getOptionalString(profile.command)?.toLowerCase();
    const parameters = this.getOptionalString(profile.parameters);
    if (!parameters || command !== 'ffmpeg') {
      return {
        id,
        name,
        isKnown: false,
        isTranscode: true,
        videoDecision: 'transcode',
        audioDecision: 'transcode',
      };
    }

    const args = this.tokenizeShellArgs(parameters);
    if (args.length === 0) {
      return {
        id,
        name,
        isKnown: false,
        isTranscode: true,
        videoDecision: 'transcode',
        audioDecision: 'transcode',
      };
    }

    const videoCodecArg = this.findLastArgValue(args, '-c:v', '-codec:v', '-vcodec');
    const audioCodecArg = this.findLastArgValue(args, '-c:a', '-codec:a', '-acodec');
    const outputFormatArg = this.findLastArgValue(args, '-f');
    const videoBitrate = this.parseBitrateKbps(this.findLastArgValue(args, '-b:v'));
    const audioBitrate = this.parseBitrateKbps(this.findLastArgValue(args, '-b:a'));
    const channels = this.getOptionalInteger(this.findLastArgValue(args, '-ac'));
    const frameRate = this.getOptionalString(this.findLastArgValue(args, '-r'));
    const dimensions =
      this.parseScaleFilter(this.findLastArgValue(args, '-vf')) ??
      this.parseResolutionArg(this.findLastArgValue(args, '-s'));

    const streamVideoCodec = this.normalizeCodec(videoCodecArg);
    const streamAudioCodec = this.normalizeCodec(audioCodecArg);
    const videoDecision = this.codecDecision(videoCodecArg);
    const audioDecision = this.codecDecision(audioCodecArg);
    const streamContainer = this.normalizeContainer(outputFormatArg);

    const streamVideoDetails =
      videoBitrate !== undefined ||
      frameRate !== undefined ||
      dimensions.width !== undefined ||
      dimensions.height !== undefined
        ? {
            ...(videoBitrate !== undefined ? { bitrate: videoBitrate } : {}),
            ...(frameRate !== undefined ? { framerate: frameRate } : {}),
            ...(dimensions.width !== undefined ? { width: dimensions.width } : {}),
            ...(dimensions.height !== undefined ? { height: dimensions.height } : {}),
          }
        : undefined;
    const streamAudioDetails =
      audioBitrate !== undefined || channels !== undefined
        ? {
            ...(audioBitrate !== undefined ? { bitrate: audioBitrate } : {}),
            ...(channels !== undefined ? { channels } : {}),
          }
        : undefined;

    return {
      id,
      name,
      streamContainer,
      bitrateKbps:
        videoBitrate !== undefined || audioBitrate !== undefined
          ? (videoBitrate ?? 0) + (audioBitrate ?? 0)
          : undefined,
      isKnown: true,
      isTranscode: videoDecision === 'transcode' || audioDecision === 'transcode',
      videoDecision,
      audioDecision,
      streamVideoCodec,
      streamAudioCodec,
      streamVideoDetails,
      streamAudioDetails,
    };
  }

  private getCredentialCacheKey(credentials: DispatcharrCredentials): string {
    const fingerprintInput = JSON.stringify([
      this.baseUrl,
      credentials.username,
      credentials.password,
    ]);
    return createHash('sha256').update(fingerprintInput, 'utf8').digest('hex');
  }

  private static purgeExpiredCredentialCache(nowMs: number): void {
    for (const [key, cached] of DispatcharrClient.credentialCache) {
      if (cached.expiresAtMs <= nowMs) {
        DispatcharrClient.credentialCache.delete(key);
      }
    }
  }

  private async buildHeaders(): Promise<Record<string, string>> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    switch (this.getTokenMode()) {
      case 'jwt':
        headers.Authorization = this.token.toLowerCase().startsWith('bearer ')
          ? this.token
          : `Bearer ${this.token}`;
        break;
      case 'api-key':
        headers['X-API-Key'] = this.token;
        break;
      case 'credentials': {
        const token = await this.getCredentialAccessToken();
        headers.Authorization = `Bearer ${token}`;
        break;
      }
      default:
        break;
    }
    return headers;
  }

  private async getCredentialAccessToken(): Promise<string> {
    const credentials = this.credentials;
    if (!credentials) {
      throw new Error('Dispatcharr credentials token is invalid');
    }

    const cacheKey = this.getCredentialCacheKey(credentials);
    DispatcharrClient.purgeExpiredCredentialCache(Date.now());
    const cached = DispatcharrClient.credentialCache.get(cacheKey);
    if (cached && cached.expiresAtMs - TOKEN_REFRESH_SKEW_MS > Date.now()) {
      return cached.accessToken;
    }

    const inFlight = DispatcharrClient.credentialRequestsInFlight.get(cacheKey);
    if (inFlight) {
      return (await inFlight).accessToken;
    }

    const request = (async (): Promise<DispatcharrCredentialAuthCache> => {
      const latestCached = DispatcharrClient.credentialCache.get(cacheKey);
      if (latestCached && latestCached.expiresAtMs - TOKEN_REFRESH_SKEW_MS > Date.now()) {
        return latestCached;
      }

      if (latestCached?.refreshToken) {
        const refreshed = await this.tryRefreshCredentialToken(latestCached.refreshToken);
        if (refreshed) {
          DispatcharrClient.credentialCache.set(cacheKey, refreshed);
          return refreshed;
        }
      }

      const authenticated = await this.authenticateWithCredentials(credentials);
      DispatcharrClient.credentialCache.set(cacheKey, authenticated);
      return authenticated;
    })();

    DispatcharrClient.credentialRequestsInFlight.set(cacheKey, request);
    try {
      return (await request).accessToken;
    } finally {
      if (DispatcharrClient.credentialRequestsInFlight.get(cacheKey) === request) {
        DispatcharrClient.credentialRequestsInFlight.delete(cacheKey);
      }
    }
  }

  private async authenticateWithCredentials(
    credentials: DispatcharrCredentials
  ): Promise<DispatcharrCredentialAuthCache> {
    const data = await fetchJson<{
      access?: unknown;
      refresh?: unknown;
    }>(`${this.baseUrl}/api/accounts/token/`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: credentials.username,
        password: credentials.password,
      }),
      service: 'dispatcharr',
      timeout: 10000,
    });
    const accessToken = typeof data.access === 'string' ? data.access.trim() : '';
    const refreshToken =
      typeof data.refresh === 'string' && data.refresh.trim() ? data.refresh.trim() : null;

    if (!accessToken) {
      throw new Error('Dispatcharr did not return an access token');
    }

    return {
      accessToken,
      refreshToken,
      expiresAtMs: decodeJwtExpiration(accessToken) ?? Date.now() + DEFAULT_ACCESS_TOKEN_TTL_MS,
    };
  }

  private async tryRefreshCredentialToken(
    refreshToken: string
  ): Promise<DispatcharrCredentialAuthCache | null> {
    try {
      const data = await fetchJson<{
        access?: unknown;
        refresh?: unknown;
      }>(`${this.baseUrl}/api/accounts/token/refresh/`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh: refreshToken }),
        service: 'dispatcharr',
        timeout: 10000,
      });
      const accessToken = typeof data.access === 'string' ? data.access.trim() : '';
      if (!accessToken) return null;
      const nextRefreshToken =
        typeof data.refresh === 'string' && data.refresh.trim()
          ? data.refresh.trim()
          : refreshToken;
      return {
        accessToken,
        refreshToken: nextRefreshToken,
        expiresAtMs: decodeJwtExpiration(accessToken) ?? Date.now() + DEFAULT_ACCESS_TOKEN_TTL_MS,
      };
    } catch {
      return null;
    }
  }

  private extractRecords(payload: unknown): Record<string, unknown>[] {
    if (Array.isArray(payload)) return payload.filter((value) => this.isRecord(value));
    if (!this.isRecord(payload)) return [];
    const candidates = [payload.results, payload.data, payload.channels, payload.programs];
    for (const candidate of candidates) {
      if (Array.isArray(candidate)) {
        return candidate.filter((value) => this.isRecord(value));
      }
    }
    return [payload];
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  private getRecordString(record: Record<string, unknown>, keys: string[]): string | undefined {
    for (const key of keys) {
      const value = record[key];
      const str =
        typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '';
      if (str) return str;
    }
    return undefined;
  }

  private getOptionalString(value: unknown): string | undefined {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      return trimmed ? trimmed : undefined;
    }
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
    return undefined;
  }

  private getOptionalInteger(value: unknown): number | undefined {
    if (typeof value === 'number' && Number.isFinite(value)) return Math.round(value);
    if (typeof value === 'string' && value.trim() !== '') {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return Math.round(parsed);
    }
    return undefined;
  }

  private tokenizeShellArgs(input: string): string[] {
    const tokens = input.match(/"[^"]*"|'[^']*'|\S+/g) ?? [];
    return tokens.map((token) => token.replace(/^['"]|['"]$/g, ''));
  }

  private findLastArgValue(args: string[], ...flags: string[]): string | undefined {
    for (let index = args.length - 2; index >= 0; index -= 1) {
      if (flags.includes(args[index] ?? '')) {
        return args[index + 1];
      }
    }
    return undefined;
  }

  private parseBitrateKbps(value: string | undefined): number | undefined {
    if (!value) return undefined;
    const match = value.trim().match(/^(\d+(?:\.\d+)?)([kKmMgG]?)$/);
    if (!match) return undefined;
    const amount = Number(match[1]);
    if (!Number.isFinite(amount) || amount <= 0) return undefined;
    const unit = match[2]?.toLowerCase() ?? '';
    if (unit === 'g') return Math.round(amount * 1_000_000);
    if (unit === 'm') return Math.round(amount * 1000);
    return Math.round(amount);
  }

  private normalizeCodec(value: string | undefined): string | undefined {
    if (!value) return undefined;
    const normalized = value.trim().toLowerCase();
    if (!normalized || normalized === 'copy') return undefined;
    if (normalized.includes('264')) return 'H264';
    if (normalized.includes('265') || normalized.includes('hevc')) return 'HEVC';
    if (normalized.includes('av1')) return 'AV1';
    if (normalized.includes('vp9')) return 'VP9';
    if (normalized.includes('aac')) return 'AAC';
    if (normalized.includes('ac3')) return 'AC3';
    if (normalized.includes('eac3')) return 'EAC3';
    if (normalized.includes('mp3')) return 'MP3';
    if (normalized.includes('opus')) return 'OPUS';
    return normalized.toUpperCase();
  }

  private codecDecision(value: string | undefined): string {
    return value && value.trim().toLowerCase() !== 'copy' ? 'transcode' : 'directplay';
  }

  private normalizeContainer(value: string | undefined): string | undefined {
    const normalized = value?.trim().toLowerCase();
    if (!normalized) return undefined;
    if (normalized === 'mp4' || normalized === 'fmp4') return 'FMP4';
    if (normalized === 'mpegts' || normalized === 'ts') return 'MPEGTS';
    return normalized.toUpperCase();
  }

  private parseResolutionArg(value: string | undefined): { width?: number; height?: number } {
    const match = value?.trim().match(/^(\d{2,5})x(\d{2,5})$/);
    if (!match) return {};
    return { width: Number(match[1]), height: Number(match[2]) };
  }

  private parseScaleFilter(value: string | undefined): { width?: number; height?: number } | null {
    if (!value) return null;
    const match = value.match(/scale=(?:w=)?(-?\d{1,5})(?::|:h=)(-?\d{1,5})/i);
    if (!match) return null;
    const width = Number(match[1]);
    const height = Number(match[2]);
    return {
      width: Number.isFinite(width) && width > 0 ? width : undefined,
      height: Number.isFinite(height) && height > 0 ? height : undefined,
    };
  }
}
