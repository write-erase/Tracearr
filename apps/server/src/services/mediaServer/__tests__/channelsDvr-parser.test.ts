import { describe, it, expect } from 'vitest';
import {
  attachDispatcharrChannelArtwork,
  parseSessionsFromDvr,
  parseDvrActivity,
  parseWatchActivity,
  parseElapsed,
  parseRecordingActivity,
} from '../channelsDvr/parser.js';

// Shapes taken from public Channels community posts; the format is undocumented.
const dvr = (activity: Record<string, unknown>) => ({ activity, busy: true });

describe('Channels DVR parser', () => {
  it('maps a recording playback to an episode session', () => {
    const [s] = parseSessionsFromDvr(
      dvr({
        '6-file-4880-10.0.0.90':
          'Watching recording Beat Bobby Flay S26E02 The Dynamic Duo 2020-08-23-1900.mpg from 10.0.0.90.',
      })
    );
    expect(s).toBeDefined();
    expect(s!.media.type).toBe('episode');
    expect(s!.episode).toMatchObject({
      showTitle: 'Beat Bobby Flay',
      seasonNumber: 26,
      episodeNumber: 2,
    });
    expect(s!.media.title).toBe('The Dynamic Duo');
    expect(s!.network).toEqual({ ipAddress: '10.0.0.90', isLocal: true });
    expect(s!.user.id).toBe('10.0.0.90');
    expect(s!.mediaId).toBe('4880');
  });

  it('uses the file preview as artwork for recordings and the guide logo route for live streams', () => {
    const sessions = parseSessionsFromDvr(
      dvr({
        '6-file-4880-10.0.0.90':
          'Watching recording Beat Bobby Flay S26E02 The Dynamic Duo 2020-08-23-1900.mpg from 10.0.0.90.',
        '6-stream-M3U-mlbradiofeeds-1429-10.100.12.98': 'Watching ch1429 MLBTV.WSH from iPad.',
      })
    );
    expect(sessions[0]!.media.thumbPath).toBe('/dvr/files/4880/preview.jpg');
    expect(sessions[1]!.media.thumbPath).toBe('/dvr/guide/channels/1429/logo');
  });

  it('parses virtual-channel episode metadata and strips the activity time from the client name', () => {
    const [session] = parseSessionsFromDvr(
      dvr({
        '6-file-378-192.168.30.9':
          'Watching Home Improvement - Season 6, Episode 24 from iPad at 0s',
      })
    );

    expect(session?.media.type).toBe('episode');
    expect(session?.episode).toEqual({
      showTitle: 'Home Improvement',
      seasonNumber: 6,
      episodeNumber: 24,
    });
    expect(session?.user.username).toBe('iPad');
    expect(session?.player.name).toBe('iPad');
  });

  it('maps a live stream and uses the client name as the user when present', () => {
    const [s] = parseSessionsFromDvr(
      dvr({
        '6-stream-M3U-mlbradiofeeds-1429-10.100.12.98': 'Watching ch1429 MLBTV.WSH on iPad',
      })
    );
    expect(s!.media.type).toBe('live');
    expect(s!.live?.channelIdentifier).toBe('1429');
    expect(s!.live?.channelTitle).toBe('MLBTV.WSH');
    expect(s!.user.username).toBe('iPad');
    expect(s!.network.ipAddress).toBe('10.100.12.98');
  });

  it('parses cellular HLS activity with an opaque key and transcoder status', () => {
    const [session] = parseSessionsFromDvr(
      dvr({
        '7-ch17-dANY-1050cb66a9c4':
          "Watching ch17 from Joe's iPhone (Transcoder Running at 2mbps: 1m36s @ 1.06x (66.79fps)): buf=0% drop=0%",
      })
    );
    expect(session?.media.type).toBe('live');
    expect(session?.live?.channelIdentifier).toBe('17');
    expect(session?.player.name).toBe("Joe's iPhone");
    expect(session?.network.ipAddress).toBe('0.0.0.0');
    expect(session?.sessionKey).toBe('7-ch17-dANY-1050cb66a9c4');
  });

  it('reads the channel from a source-named key with an IP (Android TV through a proxy)', () => {
    const parsed = parseWatchActivity({
      key: '7-ch1009-dM3U-Alabama-ip172.17.0.1',
      text: 'Watching ch1009 from onn. Full HD Streaming Device (Remux Starting: 12m20s @ 1.01x (60.65fps)): buf=0% drop=0%',
    });
    expect(parsed?.kind).toBe('live');
    expect(parsed?.sourceId).toBe('1009');
    expect(parsed?.ipAddress).toBe('172.17.0.1');
    expect(parsed?.clientName).toBe('onn. Full HD Streaming Device');
    expect(parsed?.webPlayer).toBeUndefined();

    const [session] = parseSessionsFromDvr(
      dvr({
        '7-ch1009-dM3U-Alabama-ip172.17.0.1':
          'Watching ch1009 from onn. Full HD Streaming Device (Remux Starting: 12m20s @ 1.01x (60.65fps)): buf=0% drop=0%',
      })
    );
    expect(session?.live?.channelIdentifier).toBe('1009');
    expect(session?.network.ipAddress).toBe('172.17.0.1');
    expect(session?.player.name).toBe('onn. Full HD Streaming Device');
    expect(session?.player.product).toBe('Channels');
  });

  it('reads a web-player live key ("-dANY-ip<address>") as the web player at that address', () => {
    const [session] = parseSessionsFromDvr(
      dvr({
        '7-ch1009-dANY-ip192.168.1.73':
          'Watching ch1009 from Web Player (Transcoder Running at 3mbps: 4s @ 1.18x (0.00fps)): buf=0% drop=0%',
      })
    );
    expect(session?.live?.channelIdentifier).toBe('1009');
    expect(session?.network.ipAddress).toBe('192.168.1.73');
    expect(session?.player.product).toBe('Channels Web');
    expect(session?.player.name).toBe('Web Browser (192.168.1.73)');
  });

  it('reads a subchannel from a cellular HLS key', () => {
    const parsed = parseWatchActivity({
      key: '3-ch5.1-dANY-a1b2c3',
      text: 'Watching ch5.1 from iPhone (Transcoder Running at 3mbps: 4s @ 1.00x (30.00fps)): buf=0% drop=0%',
    });
    expect(parsed?.kind).toBe('live');
    expect(parsed?.sourceId).toBe('5.1');
    expect(parsed?.ipAddress).toBeUndefined();
    expect(parsed?.webPlayer).toBeUndefined();
  });

  it('parses Remux activity as copy and keeps the Apple TV name stable', () => {
    const parsed = parseWatchActivity({
      key: '7-ch234-dANY-26688a6db1d2',
      text: "Watching ch234 from Craig's Apple TV (Remux Starting: 15m19s @ 1.01x (60.53fps)): buf=0% drop=0%",
    });

    expect(parsed?.clientName).toBe("Craig's Apple TV");
    expect(parsed?.videoDecision).toBe('copy');
    const [session] = parseSessionsFromDvr(
      dvr({
        '7-ch234-dANY-26688a6db1d2':
          "Watching ch234 from Craig's Apple TV (Remux Starting: 15m19s @ 1.01x (60.53fps)): buf=0% drop=0%",
      })
    );
    expect(session?.player.name).toBe("Craig's Apple TV");
    expect(session?.quality).toMatchObject({ isTranscode: false, videoDecision: 'copy' });
  });

  it('removes empty or populated transient transcoder parentheses from cellular client names', () => {
    const empty = parseWatchActivity({
      key: '7-ch17-dANY-empty',
      text: "Watching ch17 from Joe's iPhone (): buf=0% drop=0%",
    });
    const transcoding = parseWatchActivity({
      key: '7-ch17-dANY-transcoding',
      text: "Watching ch17 from Joe's iPhone (Transcoder Running at 2mbps: 1m36s @ 1.06x (66.79fps)): buf=0% drop=0%",
    });
    const starting = parseWatchActivity({
      key: '7-ch17-dANY-starting',
      text: "Watching ch17 from Joe's iPhone (Transcoder starting at 2mbps): buf=0% drop=0%",
    });

    expect(empty?.clientName).toBe("Joe's iPhone");
    expect(transcoding?.clientName).toBe("Joe's iPhone");
    expect(starting?.clientName).toBe("Joe's iPhone");
  });

  it('parses a real Dispatcharr-sourced live line with a stats tail', () => {
    const [s] = parseSessionsFromDvr(
      dvr({
        '6-stream-M3U-DispatcharrHLS-210-192.168.30.8':
          'Watching ch210 NFL Game Pass 11: Kansas City Chiefs vs Denver Broncos @ Nov 01 04:25 PM ET from Living Room Apple TV: buf=0% drop=0% timeouts=0 segment_timeouts=0 playlist_timeouts=0',
      })
    );
    expect(s!.user.username).toBe('Living Room Apple TV');
    expect(s!.player.name).toBe('Living Room Apple TV');
    expect(s!.network.ipAddress).toBe('192.168.30.8');
    expect(s!.live).toEqual({ channelTitle: 'NFL Game Pass 11', channelIdentifier: '210' });
    expect(s!.media.title).toBe('Kansas City Chiefs vs Denver Broncos @ Nov 01 04:25 PM ET');
    expect(s!.sessionKey).toBe('6-stream-M3U-DispatcharrHLS-210-192.168.30.8');
  });

  // Issue #89: the HDHomeRun's signal stats ended up in the client's name, and since they change
  // every few seconds each reading became a new user (fork).
  it("keeps an HDHomeRun's signal stats out of the client's name", () => {
    const reading = (strength: number, rate: string) =>
      parseWatchActivity({
        key: '7-ch4.1-dHDHR-ip192.168.1.20',
        text: `Watching ch4.1 WDIV-HD: Local 4 News from Living Room TV: strength=${strength}% quality=100% symbol=100% rate=${rate} buf=0% drop=0%`,
      });
    const first = reading(61, '6.8Mb/sec');
    const later = reading(58, '7.1Mb/sec');

    expect(first?.clientName).toBe('Living Room TV');
    expect(later?.clientName).toBe('Living Room TV');
    expect(first?.title).toBe('WDIV-HD');
    expect(first?.programme).toBe('Local 4 News');
  });

  it('keeps the stats out of the name when a playback status comes first', () => {
    const parsed = parseWatchActivity({
      key: '7-ch4.1-dHDHR-ip192.168.1.20',
      text: 'Watching ch4.1 from Living Room TV (Remux Starting: 5s @ 1.0x (60fps)): strength=61% quality=100% symbol=100% rate=6.8Mb/sec buf=0% drop=0%',
    });
    expect(parsed?.clientName).toBe('Living Room TV');
    expect(parsed?.videoDecision).toBe('copy');
  });

  it('matches artwork independently when Channels DVR users watch different channels', () => {
    const sessions = parseSessionsFromDvr(
      dvr({
        '6-stream-M3U-DispatcharrHLS-210-192.168.30.8':
          'Watching ch210 NFL Game Pass 11 from Living Room Apple TV',
        '6-stream-M3U-DispatcharrHLS-220-192.168.30.9': 'Watching ch220 ESPN from Bedroom Apple TV',
      })
    );

    const matched = attachDispatcharrChannelArtwork(sessions, 'http://192.168.30.241:8089', [
      {
        serverId: '11111111-1111-4111-8111-111111111111',
        ipAddress: '192.168.30.241',
        channelTitle: 'NFL Game Pass 11',
        channelThumb: '/api/channels/logos/210/cache/',
      },
      {
        serverId: '11111111-1111-4111-8111-111111111111',
        ipAddress: '192.168.30.241',
        channelTitle: 'ESPN',
        channelThumb: '/api/channels/logos/220/cache/',
      },
    ]);

    expect(matched[0]!.live?.channelThumb).toBe(
      'dispatcharr://11111111-1111-4111-8111-111111111111/api/channels/logos/210/cache/'
    );
    expect(matched[1]!.live?.channelThumb).toBe(
      'dispatcharr://11111111-1111-4111-8111-111111111111/api/channels/logos/220/cache/'
    );
    // The viewer IPs remain the Channels DVR clients, not the DVR server.
    expect(matched[0]!.network.ipAddress).toBe('192.168.30.8');
    expect(matched[1]!.network.ipAddress).toBe('192.168.30.9');
  });

  it('ignores anonymous Dispatcharr sessions when matching channel artwork', () => {
    const sessions = parseSessionsFromDvr(
      dvr({
        '6-stream-M3U-DispatcharrHLS-210-192.168.30.8':
          'Watching ch210 NFL Game Pass 11 from Living Room Apple TV',
      })
    );

    const matched = attachDispatcharrChannelArtwork(sessions, 'http://192.168.30.241:8089', [
      {
        serverId: '11111111-1111-4111-8111-111111111111',
        username: 'Anonymous',
        ipAddress: '192.168.30.241',
        channelTitle: 'NFL Game Pass 11',
        channelThumb: '/api/channels/logos/999/cache/',
      },
      {
        serverId: '11111111-1111-4111-8111-111111111111',
        username: 'Living Room',
        ipAddress: '192.168.30.241',
        channelTitle: 'NFL Game Pass 11',
        channelThumb: '/api/channels/logos/210/cache/',
      },
    ]);

    expect(matched[0]!.live?.channelThumb).toBe(
      'dispatcharr://11111111-1111-4111-8111-111111111111/api/channels/logos/210/cache/'
    );
  });

  it('strips the Dispatcharr server origin from absolute channel logo URLs', () => {
    const sessions = parseSessionsFromDvr(
      dvr({
        '6-stream-M3U-DispatcharrHLS-210-192.168.30.8':
          'Watching ch210 NFL Game Pass 11 from Living Room Apple TV',
      })
    );

    const matched = attachDispatcharrChannelArtwork(sessions, 'http://192.168.30.241:8089', [
      {
        serverId: 'd24c475b-1469-496a-9eb4-b5385f20dd86',
        ipAddress: '192.168.30.241',
        channelTitle: 'NFL Game Pass 11',
        channelThumb: 'http://192.168.30.241:9191/api/channels/logos/245/cache/',
      },
    ]);

    expect(matched[0]!.live?.channelThumb).toBe(
      'dispatcharr://d24c475b-1469-496a-9eb4-b5385f20dd86/api/channels/logos/245/cache/'
    );
  });

  it('does not match artwork from a Dispatcharr session on a different server IP', () => {
    const sessions = parseSessionsFromDvr(
      dvr({
        '6-stream-M3U-DispatcharrHLS-210-192.168.30.8':
          'Watching ch210 NFL Game Pass 11 from Living Room Apple TV',
      })
    );

    const matched = attachDispatcharrChannelArtwork(sessions, 'http://192.168.30.241:8089', [
      {
        serverId: '11111111-1111-4111-8111-111111111111',
        ipAddress: '192.168.30.242',
        channelTitle: 'NFL Game Pass 11',
        channelThumb: '/api/channels/logos/210/cache/',
      },
    ]);

    expect(matched[0]!.live?.channelThumb).toBeUndefined();
  });

  it('leaves artwork unchanged when matching Dispatcharr sessions conflict', () => {
    const sessions = parseSessionsFromDvr(
      dvr({
        '6-stream-M3U-DispatcharrHLS-210-192.168.30.8':
          'Watching ch210 NFL Game Pass 11 from Living Room Apple TV',
      })
    );

    const matched = attachDispatcharrChannelArtwork(sessions, 'http://192.168.30.241:8089', [
      {
        serverId: '11111111-1111-4111-8111-111111111111',
        ipAddress: '192.168.30.241',
        channelTitle: 'NFL Game Pass 11',
        channelThumb: '/api/channels/logos/210/cache/',
      },
      {
        serverId: '22222222-2222-4222-8222-222222222222',
        ipAddress: '192.168.30.241',
        channelTitle: 'NFL Game Pass 11',
        channelThumb: '/api/channels/logos/210/cache/',
      },
    ]);

    expect(matched[0]!.live?.channelThumb).toBeUndefined();
  });

  it('ignores non-viewing activity and malformed input', () => {
    expect(
      parseSessionsFromDvr(
        dvr({
          '3-processor': 'Processing newly recorded files.',
          '1-rec-abc': 'Recording NBC Nightly News',
          bad: 42,
        })
      )
    ).toEqual([]);
    expect(parseDvrActivity(null)).toEqual([]);
    expect(parseDvrActivity({ activity: [] })).toEqual([]);
    expect(parseWatchActivity({ key: 'k', text: 'Watching' })).toBeNull();
  });

  it('classifies public IPs as non-local', () => {
    const [s] = parseSessionsFromDvr(
      dvr({ '6-file-1-8.8.8.8': 'Watching recording A Movie 2020-01-01-2000.mpg from 8.8.8.8.' })
    );
    expect(s!.network.isLocal).toBe(false);
    expect(s!.media.type).toBe('movie');
  });

  describe('playback position', () => {
    it.each([
      ['40s', 40],
      ['4m15s', 255],
      ['1h2m3s', 3723],
      ['1h', 3600],
      ['12m', 720],
      ['1.5s', 1.5],
    ])('parses %s as %d seconds', (text, seconds) => {
      expect(parseElapsed(text)).toBe(seconds);
    });

    it('rejects text that is not a duration', () => {
      expect(parseElapsed('')).toBeUndefined();
      expect(parseElapsed('home')).toBeUndefined();
    });

    it('reads the position and keeps the device name stable past one minute', () => {
      const [early] = parseSessionsFromDvr(
        dvr({
          '6-file-1089-192.168.30.8':
            'Watching M*A*S*H - Season 1, Episode 1 from Living Room Apple TV at 40s',
        })
      );
      const [later] = parseSessionsFromDvr(
        dvr({
          '6-file-1089-192.168.30.8':
            'Watching M*A*S*H - Season 1, Episode 1 from Living Room Apple TV at 4m15s',
        })
      );

      expect(early?.playback.positionMs).toBe(40_000);
      expect(later?.playback.positionMs).toBe(255_000);
      expect(later?.user.username).toBe('Living Room Apple TV');
      expect(later?.user.id).toBe(early?.user.id);
    });

    it('leaves live sessions at position 0', () => {
      const [s] = parseSessionsFromDvr(
        dvr({ '6-stream-M3U-mlbradiofeeds-1429-10.100.12.98': 'Watching ch1429 MLBTV.WSH on iPad' })
      );
      expect(s?.playback.positionMs).toBe(0);
    });
  });

  it('titles an untitled daily episode by its show, not the raw activity text', () => {
    const [s] = parseSessionsFromDvr(
      dvr({
        '6-file-1340-192.168.30.8':
          'Watching News 9 @ 4a - Season 2026, Episode 1111 from Living Room Apple TV at 2m10s',
      })
    );
    expect(s?.media.title).toBe('News 9 @ 4a');
    expect(s?.episode).toEqual({
      showTitle: 'News 9 @ 4a',
      seasonNumber: 2026,
      episodeNumber: 1111,
    });
    expect(s?.playback.positionMs).toBe(130_000);
  });

  describe('recordings in progress', () => {
    it('parses channel, title, job start and end time', () => {
      expect(
        parseRecordingActivity({
          key: '0-job-1794391200-ch2',
          text: 'Recording ch2 for News 9 @ 4a until 4:30AM: buf=0% drop=0%',
        })
      ).toEqual({
        key: '0-job-1794391200-ch2',
        jobId: '1794391200-ch2',
        channelNumber: '2',
        title: 'News 9 @ 4a',
        startedAt: new Date(1794391200 * 1000),
        untilText: '4:30AM',
      });
    });

    it('handles sub-channels and lines without an end time', () => {
      const r = parseRecordingActivity({
        key: '0-job-x-ch5.1',
        text: 'Recording ch5.1 for The Price Is Right',
      });
      expect(r).toMatchObject({ channelNumber: '5.1', title: 'The Price Is Right' });
      expect(r?.untilText).toBeUndefined();
      expect(r?.startedAt).toBeUndefined();
    });

    it('ignores viewers and other activity', () => {
      expect(
        parseRecordingActivity({
          key: '6-file-1089-192.168.30.8',
          text: 'Watching M*A*S*H - Season 1, Episode 1 from Living Room Apple TV at 40s',
        })
      ).toBeNull();
      expect(parseRecordingActivity({ key: 'x', text: 'Updating guide data' })).toBeNull();
    });

    it('never turns a recording into a viewing session', () => {
      expect(
        parseSessionsFromDvr(
          dvr({
            '0-job-1794391200-ch2': 'Recording ch2 for News 9 @ 4a until 4:30AM: buf=0% drop=0%',
          })
        )
      ).toEqual([]);
    });
  });

  it('reads the Channels web player key ("7-file1109-ip192.168.30.9")', () => {
    const [s] = parseSessionsFromDvr(
      dvr({
        '7-file1109-ip192.168.30.9': 'Watching M*A*S*H - Season 1, Episode 21 from iPad at 25s',
      })
    );
    expect(s?.media.type).toBe('episode');
    expect(s?.mediaId).toBe('1109');
    expect(s?.media.thumbPath).toBe('/dvr/files/1109/preview.jpg');
    expect(s?.network.ipAddress).toBe('192.168.30.9');
    expect(s?.episode).toEqual({ showTitle: 'M*A*S*H', seasonNumber: 1, episodeNumber: 21 });
    expect(s?.playback.positionMs).toBe(25_000);
    // Channels calls it "iPad" after the app that last had that address; it is a browser.
    expect(s?.user.username).toBe('Web Browser (192.168.30.9)');
    expect(s?.player.product).toBe('Channels Web');
    expect(s?.player.platform).toBe('Web');
  });
});
