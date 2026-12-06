import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MediaSession } from '../mediaServer/types.js';

const where = vi.fn();
vi.mock('../../db/client.js', () => ({
  db: { select: () => ({ from: () => ({ where }) }) },
}));

const {
  clearRelayUsers,
  getRelayUsers,
  isChannelsDvrUserAgent,
  isRelaySession,
  withoutRelaySessions,
} = await import('../channelsDvrRelays.js');

const session = (username: string, userAgent: string | undefined): MediaSession =>
  ({
    sessionKey: `${username}:${userAgent ?? 'none'}`,
    user: { id: '7', username },
    player: { name: userAgent ?? 'Dispatcharr Client', deviceId: 'c1', product: userAgent },
  }) as unknown as MediaSession;

const users = (channelsDvr: string[] = [], mediaServers: string[] = []) => ({
  channelsDvr: new Set(channelsDvr),
  mediaServers: new Set(mediaServers),
});

describe('isChannelsDvrUserAgent', () => {
  it("recognises Channels DVR's own requests and nothing else", () => {
    expect(isChannelsDvrUserAgent('channels-dvr/2026.11.11.2228 (linux; amd64)')).toBe(true);
    expect(isChannelsDvrUserAgent('ChannelsDVR/2026.11.11')).toBe(true);
    expect(isChannelsDvrUserAgent('TiviMate/5.1.6 (Android 12)')).toBe(false);
    expect(isChannelsDvrUserAgent('Mozilla/5.0 channels-dvr/1')).toBe(false);
    expect(isChannelsDvrUserAgent(undefined)).toBe(false);
  });
});

describe('Channels DVR relays', () => {
  const relayUsers = users(['moms-house']);

  it("hides the DVR's stream for its own user, and keeps the same user in another player", () => {
    const relay = session('Moms-House', 'channels-dvr/2026.11.11.2228');
    const tivimate = session('moms-house', 'TiviMate/5.1.6');
    const otherDvr = session('my-house', 'channels-dvr/2026.11.11.2228');

    expect(isRelaySession(relay, relayUsers)).toBe(true);
    expect(withoutRelaySessions([relay, tivimate, otherDvr], relayUsers)).toEqual([
      tivimate,
      otherDvr,
    ]);
  });

  it('matches the XC login when Tracearr shows the user by first and last name', () => {
    const relay = {
      ...session('Mom Lennemann', 'channels-dvr/2026.11.11.2228'),
      user: { id: '7', username: 'Mom Lennemann', login: 'moms-house' },
    } as MediaSession;
    expect(isRelaySession(relay, users(['moms-house']))).toBe(true);
    expect(isRelaySession(relay, users(['mom lennemann']))).toBe(true);
  });

  it('keeps everything when no server names a user', () => {
    const relay = session('moms-house', 'channels-dvr/2026.11.11.2228');
    expect(withoutRelaySessions([relay], users())).toEqual([relay]);
  });
});

describe('relays for other server types (fork)', () => {
  const relayUsers = users([], ['emby-user1', 'emby-user2']);

  it("hides every stream from an Emby server's user, whatever the user agent", () => {
    // Emby sends VLC's agent for live TV, FFmpeg's when transcoding, and none for direct VOD
    const live = session('emby-user1', 'VLC/3.0.21 LibVLC/3.0.21');
    const transcode = session('emby-user1', 'Lavf/59.27.100');
    const vod = session('emby-user2', undefined);
    const jane = session('jane', 'TiviMate/5.1.6');

    expect(withoutRelaySessions([live, transcode, vod, jane], relayUsers)).toEqual([jane]);
  });

  it("doesn't need Channels DVR's user agent for an Emby server's user", () => {
    expect(isRelaySession(session('emby-user1', 'VLC/3.0.21'), relayUsers)).toBe(true);
    // The same name under a Channels DVR server would still need Channels DVR's agent
    expect(isRelaySession(session('emby-user1', 'VLC/3.0.21'), users(['emby-user1']))).toBe(false);
  });
});

describe('getRelayUsers', () => {
  beforeEach(() => {
    clearRelayUsers();
    where.mockReset();
  });

  it('reads each server type into its own list, several names per server', async () => {
    where.mockResolvedValue([
      { type: 'channels_dvr', dispatcharrUser: ' Moms-House ' },
      { type: 'emby', dispatcharrUser: 'emby-live, emby-vod' },
      { type: 'jellyfin', dispatcharrUser: '' },
      { type: 'silo', dispatcharrUser: 'silo-box' },
      { type: 'tofa', dispatcharrUser: 'tofa-box' },
    ]);
    expect(await getRelayUsers(1)).toEqual(
      users(['moms-house'], ['emby-live', 'emby-vod', 'silo-box', 'tofa-box'])
    );
  });

  it('reads the names once and reuses them for a while', async () => {
    where.mockResolvedValue([{ type: 'channels_dvr', dispatcharrUser: 'moms-house' }]);
    const now = 1_000_000;
    await getRelayUsers(now);
    await getRelayUsers(now + 10_000);
    expect(where).toHaveBeenCalledTimes(1);
    await getRelayUsers(now + 31_000);
    expect(where).toHaveBeenCalledTimes(2);
  });

  it('reads again after a server changes its users', async () => {
    where.mockResolvedValue([{ type: 'emby', dispatcharrUser: 'a' }]);
    await getRelayUsers(1);
    clearRelayUsers();
    where.mockResolvedValue([{ type: 'emby', dispatcharrUser: 'b' }]);
    expect(await getRelayUsers(2)).toEqual(users([], ['b']));
  });

  it('hides nothing when the names cannot be read', async () => {
    where.mockRejectedValue(new Error('db down'));
    expect(await getRelayUsers(1)).toEqual(users());
  });
});
