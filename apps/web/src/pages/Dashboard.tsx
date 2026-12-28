import { Suspense, useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Play,
  Clock,
  AlertTriangle,
  MapPin,
  Calendar,
  Tv,
  Users,
  ArrowRight,
  Server as ServerIcon,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { StatCard } from '@/components/ui/stat-card';
import { ServerResourcesSection } from '@/components/charts/ServerResourcesSection';
import { ErrorState } from '@/components/library/ErrorState';
import { NowPlayingSection } from '@/components/dashboard/NowPlayingSection';
import {
  RecordingNowSection,
  channelsVersionsFor,
  serverVersionsFor,
} from '@/components/dashboard/RecordingNowSection';
import { DispatcharrSection } from '@/components/dashboard/DispatcharrSection';
import { SectionHeading } from '@/components/dashboard/SectionHeading';
import { PersonalDashboard } from '@/components/dashboard/PersonalDashboard';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  useDashboardStats,
  useActiveSessions,
  useChannelsRecordings,
  useDispatcharrOverview,
} from '@/hooks/queries';
import { useServers } from '@/hooks/queries/useServers';
import { useAuth } from '@/hooks/useAuth';
import { useServer } from '@/hooks/useServer';
import { useServerColorMap } from '@/hooks/useServerColorMap';
import { useSocket } from '@/hooks/useSocket';
import { serverLinkBase } from '@tracearr/shared';
import { formatWatchTime } from '@/lib/dateFormat';
import { lazyPage } from '@/lib/lazyPage';
import { cn } from '@/lib/utils';

const StreamCard = lazyPage(() => import('@/components/map/StreamCard').then((m) => m.StreamCard));

function ServerDashboard({ actions }: { actions?: ReactNode }) {
  const { t } = useTranslation(['pages', 'common']);
  const { selectedServerIds, selectedServers, isMultiServer } = useServer();

  // Channels DVR recordings in progress: only asked for when a Channels server is selected.
  const channelsServers = useMemo(
    () => selectedServers.filter((s) => s.type === 'channels_dvr' && !s.historicalAt),
    [selectedServers]
  );
  const channelsServerIds = useMemo(() => channelsServers.map((s) => s.id), [channelsServers]);
  const channelsLinkBases = useMemo(
    () => Object.fromEntries(channelsServers.map((s) => [s.id, serverLinkBase(s)])),
    [channelsServers]
  );
  // The versions the server list already carries show as a pill, "Update available" or
  // "Up to date", to owners and admins only, since it links into the Channels DVR web UI.
  const { user } = useAuth();
  const canManageServers = user?.role === 'owner' || user?.role === 'admin';
  const channelsVersions = useMemo(
    () => (canManageServers ? channelsVersionsFor(channelsServers) : []),
    [canManageServers, channelsServers]
  );
  const { data: schedule } = useChannelsRecordings(channelsServerIds.length > 0);
  // The Dispatcharr card (fork): only asked for when a Dispatcharr server is selected, and it
  // shares the row with the Channels DVR card when one of those is selected too.
  const dispatcharrServers = useMemo(
    () => selectedServers.filter((s) => s.type === 'dispatcharr' && !s.historicalAt),
    [selectedServers]
  );
  const dispatcharrServerIds = useMemo(
    () => dispatcharrServers.map((s) => s.id),
    [dispatcharrServers]
  );
  const dispatcharrVersions = useMemo(
    () => (canManageServers ? serverVersionsFor(dispatcharrServers, 'dispatcharr') : []),
    [canManageServers, dispatcharrServers]
  );
  const { data: dispatcharrData } = useDispatcharrOverview(dispatcharrServerIds.length > 0);
  const dispatcharrOverview = useMemo(
    () => dispatcharrData?.data.filter((server) => dispatcharrServerIds.includes(server.serverId)),
    [dispatcharrData, dispatcharrServerIds]
  );
  const showsChannels = channelsServerIds.length > 0;
  const showsDispatcharr = dispatcharrServerIds.length > 0;
  const dvr = useMemo(() => {
    if (!schedule) return undefined;
    const selected = (entry: { serverId: string }) => channelsServerIds.includes(entry.serverId);
    return {
      recordings: schedule.data.filter(selected),
      upcoming: schedule.upcoming.filter(selected),
      tuners: schedule.tuners.filter(selected),
      disks: schedule.disks.filter(selected),
      recent: schedule.recent.filter(selected),
      streams: schedule.streams.filter(selected),
    };
  }, [schedule, channelsServerIds]);
  const { isConnected } = useSocket();
  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsError,
    error: statsErrorObj,
    refetch: refetchStats,
  } = useDashboardStats(selectedServerIds);
  const {
    data: sessions,
    isError: sessionsError,
    error: sessionsErrorObj,
    refetch: refetchSessions,
  } = useActiveSessions(selectedServerIds, isConnected);

  const serverColorMap = useServerColorMap();

  // Sort sessions by server display order so cards group by server
  const sortedSessions = useMemo(() => {
    if (!sessions) return undefined;
    const orderMap = new Map(selectedServers.map((s) => [s.id, s.displayOrder ?? 0]));
    return [...sessions].sort(
      (a, b) => (orderMap.get(a.serverId) ?? 0) - (orderMap.get(b.serverId) ?? 0)
    );
  }, [sessions, selectedServers]);

  const hasActiveStreams = (sessions?.length ?? 0) > 0;

  if (statsError || sessionsError) {
    return (
      <ErrorState
        title={t('common:errors.somethingWentWrong')}
        message={
          statsErrorObj?.message ?? sessionsErrorObj?.message ?? t('common:errors.unexpectedError')
        }
        onRetry={() => {
          void refetchStats();
          void refetchSessions();
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Today Stats Section */}
      <section>
        <SectionHeading icon={Calendar} title={t('common:time.today')} actions={actions} />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          <StatCard
            icon={AlertTriangle}
            label={t('dashboard.alerts')}
            value={stats?.alertsLast24h ?? 0}
            isLoading={statsLoading}
            href="/violations"
          />
          <StatCard
            icon={Play}
            label={t('dashboard.vodPlays')}
            value={stats?.todayPlays ?? 0}
            isLoading={statsLoading}
            href="/history"
            subValue={
              stats?.todaySessions && stats.todaySessions > stats.todayPlays
                ? t('common:count.session', { count: stats.todaySessions })
                : undefined
            }
          />
          <StatCard
            icon={Clock}
            label={t('dashboard.vodWatchTime')}
            value={formatWatchTime(stats?.watchTimeMs ?? 0)}
            subValue={
              stats?.listenTimeMs
                ? `${t('common:labels.listenTime')} ${formatWatchTime(stats.listenTimeMs)}`
                : undefined
            }
            isLoading={statsLoading}
            href="/stats/activity"
          />
          <StatCard
            icon={Tv}
            label={t('dashboard.tvSessions')}
            value={stats?.tvSessions ?? 0}
            isLoading={statsLoading}
            href="/history"
            subValue={
              stats ? t('common:count.channel', { count: stats.tvChannels ?? 0 }) : undefined
            }
          />
          <StatCard
            icon={Clock}
            label={t('dashboard.tvWatchTime')}
            value={`${stats?.tvWatchTimeHours ?? 0}h`}
            isLoading={statsLoading}
            href="/stats/activity"
          />
          <StatCard
            icon={Users}
            label={t('dashboard.activeUsers')}
            value={stats?.activeUsersToday ?? 0}
            isLoading={statsLoading}
            href="/stats/people"
          />
        </div>
      </section>

      <NowPlayingSection sessions={sortedSessions} />

      {(showsChannels || showsDispatcharr) && (
        <div
          className={cn(
            'grid items-start gap-4',
            showsChannels && showsDispatcharr && 'lg:grid-cols-2'
          )}
        >
          <RecordingNowSection
            title={channelsServers.length === 1 ? channelsServers[0]?.name : undefined}
            recordings={dvr?.recordings}
            upcoming={dvr?.upcoming}
            tuners={dvr?.tuners}
            disks={dvr?.disks}
            recent={dvr?.recent}
            streams={dvr?.streams}
            versions={channelsVersions}
            linkBases={channelsLinkBases}
            showServer={channelsServerIds.length > 1}
            halfWidth={showsDispatcharr}
          />
          <DispatcharrSection
            title={dispatcharrServers.length === 1 ? dispatcharrServers[0]?.name : undefined}
            overview={dispatcharrOverview}
            versions={dispatcharrVersions}
            showServer={dispatcharrServerIds.length > 1}
          />
        </div>
      )}

      {/* Stream Map - only show when there are active streams */}
      {hasActiveStreams && (
        <section>
          <SectionHeading icon={MapPin} title={t('dashboard.streamLocations')} />
          <Card className="overflow-hidden py-0">
            <Suspense fallback={<div className="bg-muted/30 h-[320px] w-full animate-pulse" />}>
              <StreamCard
                sessions={sessions}
                height={320}
                isMultiServer={isMultiServer}
                serverColorMap={serverColorMap}
              />
            </Suspense>
          </Card>
        </section>
      )}

      <ServerResourcesSection />
    </div>
  );
}

const VIEW_KEY = 'tracearr_dashboard_view';

type DashboardView = 'admin' | 'me';

function isView(value: unknown): value is DashboardView {
  return value === 'admin' || value === 'me';
}

function storedView(): DashboardView | null {
  try {
    const stored = localStorage.getItem(VIEW_KEY);
    return isView(stored) ? stored : null;
  } catch {
    return null;
  }
}

function ViewToggle({
  value,
  onChange,
}: {
  value: DashboardView;
  onChange: (next: DashboardView) => void;
}) {
  const { t } = useTranslation('pages');

  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={(next) => isView(next) && onChange(next)}
      variant="outline"
      size="sm"
      aria-label={t('dashboard.view.label')}
      className="w-full sm:w-auto"
    >
      <ToggleGroupItem value="admin" className="flex-1 sm:flex-none">
        {t('dashboard.view.admin')}
      </ToggleGroupItem>
      <ToggleGroupItem value="me" className="flex-1 sm:flex-none">
        {t('dashboard.view.me')}
      </ToggleGroupItem>
    </ToggleGroup>
  );
}

function DashboardPage({ children }: { children: ReactNode }) {
  const { t } = useTranslation('nav');

  return (
    <>
      <h1 className="sr-only">{t('dashboard')}</h1>
      {children}
    </>
  );
}

function NoServers() {
  const { t } = useTranslation(['pages', 'settings']);

  return (
    <EmptyState
      icon={ServerIcon}
      title={t('settings:servers.noServersConnected')}
      description={t('dashboard.noServers')}
    >
      <Button asChild>
        <Link to="/settings/servers/connections">
          {t('settings:nav.sections.connections')}
          <ArrowRight />
        </Link>
      </Button>
    </EmptyState>
  );
}

export function Dashboard() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: servers, isSuccess: serversLoaded } = useServers();

  if (user?.role === 'member') {
    return (
      <DashboardPage>
        <PersonalDashboard />
      </DashboardPage>
    );
  }
  if (user?.role === 'owner' && serversLoaded && servers.length === 0) {
    return (
      <DashboardPage>
        <NoServers />
      </DashboardPage>
    );
  }
  // Viewing as an admin shows what that admin lands on, with no toggle and no stored choice
  if (user?.impersonatedBy) {
    return (
      <DashboardPage>
        <ServerDashboard />
      </DashboardPage>
    );
  }

  const param = searchParams.get('view');
  const view = isView(param) ? param : (storedView() ?? 'admin');

  const select = (next: DashboardView) => {
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      // storage is unavailable; the URL still carries the choice
    }
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        params.set('view', next);
        return params;
      },
      { replace: true }
    );
  };

  const toggle = <ViewToggle value={view} onChange={select} />;
  return (
    <DashboardPage>
      {view === 'me' ? (
        <PersonalDashboard actions={toggle} />
      ) : (
        <ServerDashboard actions={toggle} />
      )}
    </DashboardPage>
  );
}
