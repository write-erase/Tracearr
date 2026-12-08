/**
 * Hiding the Dispatcharr side of a stream another server is relaying.
 *
 * When another server (Channels DVR, Plex, Jellyfin, Emby, tofa or Silo) gets channels or VOD
 * from Dispatcharr,
 * everything it plays is also a Dispatcharr stream, so one viewer shows up twice. With an M3U
 * source that stream is anonymous and "ignore anonymous streams" hides it; with an XC login it
 * carries that user's name. Such a server can name the Dispatcharr users it signs in as (their
 * XC logins, or the names Tracearr shows for them; either matches), and their Dispatcharr streams
 * are then left out of Now Playing and history:
 *
 * - Channels DVR: only streams whose user agent is Channels DVR's own (`channels-dvr/…`), so the
 *   same user in another player still shows.
 * - Every other server type (fork): every stream from that user, whatever its user agent. Emby
 *   sends VLC's for live TV, FFmpeg's when transcoding and none at all for direct VOD, so the
 *   agent can't tell its streams apart; the user is expected to be one only that server uses.
 */

import { and, inArray, isNotNull } from 'drizzle-orm';
import { DISPATCHARR_RELAY_SERVER_TYPES, splitDispatcharrUsers } from '@tracearr/shared';
import { db } from '../db/client.js';
import { servers } from '../db/schema.js';
import { liveServerCondition } from './liveServers.js';
import type { MediaSession } from './mediaServer/types.js';

/** How long the list of relay users is reused; editing a server clears it at once. */
const CACHE_TTL_MS = 30_000;

/** The Dispatcharr users servers sign in as, by how their streams are recognised. */
export interface RelayUsers {
  /** Channels DVR servers' users: hidden only with Channels DVR's own user agent */
  channelsDvr: Set<string>;
  /** Every other server type's users (Plex, Jellyfin, Emby, tofa, Silo): hidden whatever the user agent */
  mediaServers: Set<string>;
}

const NO_RELAY_USERS: RelayUsers = { channelsDvr: new Set(), mediaServers: new Set() };

let cache: { users: RelayUsers; expiresAt: number } | null = null;

/** Names compare without case or surrounding spaces. */
export function relayUserKey(name: string): string {
  return name.trim().toLowerCase();
}

/** Channels DVR's own requests: `channels-dvr/2026.11.11.2228 (linux; amd64)` and the like. */
export function isChannelsDvrUserAgent(userAgent: string | undefined): boolean {
  return !!userAgent && /^channels[-_ ]?dvr\//i.test(userAgent.trim());
}

/** A Dispatcharr stream that is another server fetching a channel or VOD for itself. */
export function isRelaySession(session: MediaSession, relayUsers: RelayUsers): boolean {
  // The XC login is what's in the M3U link; the display name is what Tracearr shows. Either works.
  const names = [session.user.username, session.user.login]
    .filter((name): name is string => !!name)
    .map(relayUserKey);
  if (names.some((name) => relayUsers.mediaServers.has(name))) return true;
  if (relayUsers.channelsDvr.size === 0) return false;
  const userAgent = session.player.product ?? session.player.name;
  return (
    isChannelsDvrUserAgent(userAgent) && names.some((name) => relayUsers.channelsDvr.has(name))
  );
}

export function withoutRelaySessions(
  sessions: MediaSession[],
  relayUsers: RelayUsers
): MediaSession[] {
  if (relayUsers.channelsDvr.size === 0 && relayUsers.mediaServers.size === 0) return sessions;
  return sessions.filter((session) => !isRelaySession(session, relayUsers));
}

/** The Dispatcharr users live servers of every type but Dispatcharr sign in as. */
export async function getRelayUsers(now: number = Date.now()): Promise<RelayUsers> {
  if (cache && cache.expiresAt > now) return cache.users;
  try {
    return await readRelayUsers(now);
  } catch {
    // Hiding is a tidy-up: if it can't be read, show the duplicate rather than drop the poll.
    return cache?.users ?? NO_RELAY_USERS;
  }
}

async function readRelayUsers(now: number): Promise<RelayUsers> {
  const rows = await db
    .select({ type: servers.type, dispatcharrUser: servers.dispatcharrUser })
    .from(servers)
    .where(
      and(
        inArray(servers.type, [...DISPATCHARR_RELAY_SERVER_TYPES]),
        isNotNull(servers.dispatcharrUser),
        liveServerCondition
      )
    );
  const users: RelayUsers = { channelsDvr: new Set(), mediaServers: new Set() };
  for (const row of rows) {
    const into = row.type === 'channels_dvr' ? users.channelsDvr : users.mediaServers;
    for (const name of splitDispatcharrUsers(row.dispatcharrUser)) into.add(relayUserKey(name));
  }
  cache = { users, expiresAt: now + CACHE_TTL_MS };
  return users;
}

/** Called when a server's Dispatcharr users change, so the next poll uses them. */
export function clearRelayUsers(): void {
  cache = null;
}
