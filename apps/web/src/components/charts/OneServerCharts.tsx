import { liveStatsGapSeconds, SERVER_PROFILES, type Server } from '@tracearr/shared';
import type { useServerLiveStats } from '@/hooks/queries/useServers';
import { ServerBandwidthChart } from './BandwidthChart';
import { showsBandwidth } from './liveServers';
import { LiveChartGrid } from './LiveStatCard';
import { ServerResourceCharts } from './ServerResourceCharts';

interface OneServerChartsProps extends Omit<ReturnType<typeof useServerLiveStats>, 'isLoading'> {
  server: Server;
  isLoading?: boolean;
}

/** The live CPU, RAM and bandwidth cards of one server. */
export function OneServerCharts({
  server,
  statistics,
  statisticsAverages,
  bandwidth,
  bandwidthAverages,
  clockSkewMs,
  isLoading,
}: OneServerChartsProps) {
  const profile = SERVER_PROFILES[server.type];
  const bandwidthShown = showsBandwidth(server.type, bandwidth?.length ?? 0);
  const shared = {
    server,
    isLoading,
    gapSeconds: liveStatsGapSeconds(server.type),
    clockSkewMs,
  };
  return (
    <LiveChartGrid bandwidth={bandwidthShown}>
      <ServerResourceCharts
        {...shared}
        data={statistics}
        averages={statisticsAverages}
        processLabel={profile.displayName}
      />
      {bandwidthShown && (
        <ServerBandwidthChart
          {...shared}
          data={bandwidth}
          averages={bandwidthAverages}
          samples={statistics}
        />
      )}
    </LiveChartGrid>
  );
}
