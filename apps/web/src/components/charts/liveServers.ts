import { useMemo, useState } from 'react';
import {
  SERVER_PROFILES,
  type LiveStatsState,
  type Server,
  type ServerResourceDataPoint,
  type ServerType,
} from '@tracearr/shared';
import { liveAverages, type ServerLiveStatsSeries } from '@/hooks/queries/useServers';
import { serverLineColor } from './serverLines';

export interface LiveStates {
  statistics: LiveStatsState;
  bandwidth: LiveStatsState;
}

/** A live server with everything its row or list entry prints. */
export interface LiveServer {
  server: Server;
  color: string;
  stats: ServerLiveStatsSeries;
  states: LiveStates;
  averages: ReturnType<typeof liveAverages>;
  /** Process figures drawn from the machine's, as the server reports none of its own (fork) */
  systemFigures?: readonly ProcessFigure[];
}

type ProcessFigure = 'processCpuUtilization' | 'processMemoryUtilization';

const HOST_FIGURE = {
  processCpuUtilization: 'hostCpuUtilization',
  processMemoryUtilization: 'hostMemoryUtilization',
} as const;

/** Dispatcharr and Channels DVR show the machine's CPU or RAM where they report none of their own (fork). */
export function fallsBackToHost(type: ServerType): boolean {
  return type === 'dispatcharr' || type === 'channels_dvr';
}

/** Whether a server's bandwidth chart shows: Dispatcharr's once its metrics plugin has sent a sample (fork). */
export function showsBandwidth(type: ServerType, samples: number): boolean {
  const profile = SERVER_PROFILES[type];
  return profile.reportsBandwidth && (profile.hostStats !== 'dispatcharrPlugin' || samples > 0);
}

/** The stats with each process figure the server never reports taken from the machine's (fork). */
export function withHostFigures(
  server: Server,
  stats: ServerLiveStatsSeries
): { stats: ServerLiveStatsSeries; systemFigures: ProcessFigure[] } {
  if (!fallsBackToHost(server.type)) return { stats, systemFigures: [] };
  const figures = Object.keys(HOST_FIGURE) as ProcessFigure[];
  const systemFigures = figures.filter(
    (key) =>
      !stats.statistics.some((p) => p[key] != null) &&
      stats.statistics.some((p) => p[HOST_FIGURE[key]] != null)
  );
  if (systemFigures.length === 0) return { stats, systemFigures };
  const fill = (point: ServerResourceDataPoint): ServerResourceDataPoint => {
    const filled = { ...point };
    for (const key of systemFigures) filled[key] = point[HOST_FIGURE[key]];
    return filled;
  };
  return {
    stats: {
      ...stats,
      statistics: stats.statistics.map(fill),
      currentStatistics: stats.currentStatistics && fill(stats.currentStatistics),
    },
    systemFigures,
  };
}

const LIVE_REPLIES_AFTER_STALE = 2;

interface Steady {
  shown: LiveStatsState;
  liveReplies: number;
}

function steady(previous: Steady | undefined, state: LiveStatsState): Steady {
  if (state !== 'live' || previous?.shown !== 'stale') return { shown: state, liveReplies: 0 };
  const liveReplies = previous.liveReplies + 1;
  return { shown: liveReplies < LIVE_REPLIES_AFTER_STALE ? 'stale' : 'live', liveReplies };
}

type SteadyById = ReadonlyMap<string, { statistics: Steady; bandwidth: Steady }>;

function nextStates(previous: SteadyById, series: ServerLiveStatsSeries[]): SteadyById {
  return new Map(
    series.map((s) => {
      const before = previous.get(s.serverId);
      return [
        s.serverId,
        {
          statistics: steady(before?.statistics, s.statisticsStatus.state),
          bandwidth: steady(before?.bandwidth, s.bandwidthStatus.state),
        },
      ];
    })
  );
}

const NOTHING_SHOWN: SteadyById = new Map();

/**
 * The state each server is drawn in. A value turns old at once, and current again only after a
 * second live reply, so a connection that keeps falling behind does not blink.
 */
export function useSteadyStates(series: ServerLiveStatsSeries[]): ReadonlyMap<string, LiveStates> {
  const [current, setCurrent] = useState(() => ({
    series,
    byId: nextStates(NOTHING_SHOWN, series),
  }));
  let { byId } = current;
  if (current.series !== series) {
    byId = nextStates(byId, series);
    setCurrent({ series, byId });
  }
  return useMemo(
    () =>
      new Map(
        [...byId].map(([id, { statistics, bandwidth }]) => [
          id,
          { statistics: statistics.shown, bandwidth: bandwidth.shown },
        ])
      ),
    [byId]
  );
}

/** The given servers that have live stats, in their order. */
export function toLiveServers(
  servers: Server[],
  series: ServerLiveStatsSeries[],
  states: ReadonlyMap<string, LiveStates>,
  serverNowSeconds: number
): LiveServer[] {
  const byId = new Map(series.map((s) => [s.serverId, s]));
  return servers.flatMap((server, index) => {
    const reported = byId.get(server.id);
    const shown = states.get(server.id);
    if (!reported || !shown) return [];
    const { stats, systemFigures } = withHostFigures(server, reported);
    return [
      {
        server,
        color: serverLineColor(server, index),
        stats,
        states: shown,
        averages: liveAverages(stats, serverNowSeconds),
        ...(systemFigures.length > 0 ? { systemFigures } : {}),
      },
    ];
  });
}

const BITS = 8;

/** Bits per second a server moves now, or null without a reading. */
export function currentBitrate({ stats }: LiveServer): number | null {
  const now = stats.currentBandwidth;
  return now && (now.local + now.remote) * BITS;
}

/** Average bits per second over the window. A server that answers and sent nothing averages zero. */
export function averageBitrate({ stats, averages }: LiveServer): number | null {
  const average = averages.bandwidthAverages;
  if (average) return (average.local + average.remote) * BITS;
  return stats.currentBandwidth && 0;
}
