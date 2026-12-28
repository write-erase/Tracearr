import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Play, Pause, Server, Subtitles, X } from 'lucide-react';
import { getAvatarUrl } from '@/components/users/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  cn,
  formatLocationCompact,
  getBufferedPercent,
  getDeviceDisplayName,
  getMediaDisplay,
  getMediaLinks,
} from '@/lib/utils';
import { imageProxyUrl } from '@/lib/api';
import { formatDate, formatDuration } from '@/lib/dateFormat';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { playbackBadge } from '@/lib/playbackBadge';
import { useEstimatedProgress } from '@/hooks/useEstimatedProgress';
import { useAuth } from '@/hooks/useAuth';
import { useServer } from '@/hooks/useServer';
import { ServerColorAccent, ServerName } from '@/components/server';
import { TerminateSessionDialog } from './TerminateSessionDialog';
import { DeviceBrandIcon } from './DeviceBrandIcon';
import { DeviceTypeIcon } from './DeviceTypeIcon';
import { CatchupIcon } from './CatchupIcon';
import { formatDispatcharrCatchupClock } from './useDispatcharrCatchupCardProgress';
import { LocalBadge } from './LocalBadge';
import { AvatarWithProfile } from './AvatarWithProfile';
import { MediaPageLink } from '@/components/media/MediaPageLink';
import {
  PLAYBACK_DECISION_LABEL_KEYS,
  POSTER_IMAGE_SIZE,
  isDockerGatewayAddress,
  isTailscaleAddress,
  type ActiveSession,
} from '@tracearr/shared';

interface NowPlayingCardProps {
  session: ActiveSession;
  onClick?: () => void;
}

function getCardMediaDisplay(session: ActiveSession): { title: string; subtitle: string | null } {
  if (session.mediaType === 'live') {
    // Plex and tofa name the program's show first, the channel under it (upstream #1441)
    if (session.server.type === 'plex' || session.server.type === 'tofa') {
      return getMediaDisplay(session);
    }
    const channelTitle = session.channelTitle?.trim() || session.mediaTitle;
    const programTitle = session.mediaTitle?.trim() || null;
    const subtitle = programTitle && programTitle !== channelTitle ? programTitle : null;
    return { title: channelTitle, subtitle };
  }

  if (session.mediaType === 'episode' && session.grandparentTitle) {
    const episodeInfo =
      session.seasonNumber && session.episodeNumber
        ? `S${session.seasonNumber.toString().padStart(2, '0')} E${session.episodeNumber.toString().padStart(2, '0')}`
        : '';
    // Untitled episodes (daily news, talk shows) carry the show name as their title;
    // don't repeat it under the show name.
    const episodeTitle =
      session.mediaTitle && session.mediaTitle !== session.grandparentTitle
        ? session.mediaTitle
        : null;
    return {
      title: session.grandparentTitle,
      subtitle: [episodeInfo, episodeTitle].filter(Boolean).join(' · ') || session.mediaTitle,
    };
  }

  if (session.mediaType === 'track') {
    const parts: string[] = [];
    if (session.artistName) parts.push(session.artistName);
    if (session.albumName) parts.push(session.albumName);
    return {
      title: session.mediaTitle,
      subtitle: parts.length > 0 ? parts.join(' · ') : null,
    };
  }

  return {
    title: session.mediaTitle,
    subtitle: session.year ? `${session.year}` : null,
  };
}

// Get device icon based on platform/device info
function DeviceIcon({ session, className }: { session: ActiveSession; className?: string }) {
  return (
    <DeviceTypeIcon
      platform={session.platform}
      device={session.device}
      product={session.product}
      className={className}
    />
  );
}

function PlaybackOverlay({ isPaused }: { isPaused: boolean }) {
  return (
    <div
      data-testid="artwork-playback-overlay"
      className={cn(
        'absolute inset-0 flex items-center justify-center transition-opacity',
        isPaused ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
      )}
    >
      {isPaused ? (
        <Pause className="relative h-8 w-8 shrink-0 text-white" />
      ) : (
        <Play className="relative h-8 w-8 shrink-0 text-white" />
      )}
    </div>
  );
}

export function NowPlayingCard({ session, onClick }: NowPlayingCardProps) {
  const { title, subtitle: mediaSubtitle } = getCardMediaDisplay(session);
  const mediaLinks = getMediaLinks(session);
  const { user } = useAuth();
  const { t } = useTranslation(['common', 'pages', 'settings']);
  const subtitle =
    session.mediaType === 'trailer'
      ? [t('pages:automations.options.trailer'), mediaSubtitle].filter(Boolean).join(' · ')
      : mediaSubtitle;
  const { isMultiServer, servers } = useServer();
  const [showTerminateDialog, setShowTerminateDialog] = useState(false);
  // Read when the tooltip opens: while playing, now plus what's left stays put.
  const [endsAt, setEndsAt] = useState<number | null>(null);

  // Only admin/owner can terminate sessions, and session must support termination
  // (some Plex clients like Plexamp don't provide the required Session.id)
  const canTerminate = (user?.role === 'admin' || user?.role === 'owner') && session.canTerminate;
  const stopRefused =
    servers.find((server) => server.id === session.serverId)?.canStopStreams === false;

  // Channels DVR stops playback by calling the Channels app on the device itself, which only
  // works on the local network. Remote sessions get a message instead of the dialog.
  const isChannelsDvr = session.server.type === 'channels_dvr';
  // The Channels web player (a browser) cannot be stopped: there is no app to send the stop to.
  const isChannelsWeb = isChannelsDvr && session.product === 'Channels Web';
  // Behind a proxy into the DVR's container the device is out of reach; a Tailscale viewer is
  // tried, since a Tracearr server on the tailnet reaches it (fork).
  const isProxiedChannels = isChannelsDvr && isDockerGatewayAddress(session.ipAddress);
  const isRemoteChannels =
    isChannelsDvr && !session.isLocal && !isTailscaleAddress(session.ipAddress);
  // New streams are held as pending for their first 30 seconds before they are saved, and
  // only saved sessions can be terminated ("Session not found" otherwise).
  const isPending = session.pending === true;
  const webNotPossible = t('pages:terminateStream.webNotPossible', {
    defaultValue: "Tracearr can't stop Channels DVR streams playing in a web browser.",
  });
  const pendingNotYet = t('pages:terminateStream.pendingNotYet', {
    defaultValue: 'This stream can be stopped once it has been playing for 30 seconds.',
  });
  const remoteNotPossible = t('pages:terminateStream.remoteNotPossible', {
    defaultValue:
      'Tracearr can only stop Channels DVR streams on devices within your local network.',
  });
  const proxiedNotPossible = t('pages:terminateStream.proxiedNotPossible', {
    defaultValue:
      "This device reaches Channels DVR through a proxy, so Tracearr can't reach it to stop the stream.",
  });

  // Use estimated progress for smooth updates between SSE/poll events
  const { estimatedProgressMs, progressPercent } = useEstimatedProgress(session);
  const isDispatcharrCatchup =
    session.server.type === 'dispatcharr' &&
    session.mediaType === 'live' &&
    session.dispatcharrPlaybackKind === 'catchup';

  // Time remaining based on estimated progress
  const remaining =
    session.totalDurationMs && estimatedProgressMs
      ? session.totalDurationMs - estimatedProgressMs
      : null;

  // Keep the shared server cache key, but refresh browser copies from before
  // the one-time uncropped-artwork cache migration.
  const posterUrl = session.thumbPath
    ? imageProxyUrl(
        session.serverId,
        session.thumbPath,
        POSTER_IMAGE_SIZE.width,
        POSTER_IMAGE_SIZE.height
      ) + '&artwork=2'
    : null;

  // User avatar URL (proxied for Jellyfin/Emby)
  const avatarUrl = getAvatarUrl(session.serverId, session.user.thumbUrl, 28) ?? undefined;

  const deviceName = getDeviceDisplayName(session);
  const displayName = session.user.identityName ?? session.user.username;
  const isPaused = session.state === 'paused';
  const isDispatcharrLive =
    !isDispatcharrCatchup && session.server.type === 'dispatcharr' && session.mediaType === 'live';
  const dispatcharrProvider = isDispatcharrLive
    ? session.transcodeInfo?.dispatcharrProviderName?.trim()
    : undefined;
  const dispatcharrLiveSpeed =
    isDispatcharrLive &&
    session.transcodeInfo?.speed !== undefined &&
    Number.isFinite(session.transcodeInfo.speed)
      ? `${session.transcodeInfo.speed.toFixed(2)}x`
      : null;
  const dispatcharrLiveLabel =
    [dispatcharrLiveSpeed, dispatcharrProvider ? `(${dispatcharrProvider})` : null]
      .filter(Boolean)
      .join(' ') || null;
  const playbackStateLabel = session.buffering ? t('playback.buffering') : t('playback.paused');
  const dispatcharrStateLabel = dispatcharrProvider
    ? `${playbackStateLabel} (${dispatcharrProvider})`
    : playbackStateLabel;
  const catchupStartLabel = formatDispatcharrCatchupClock(
    session.dispatcharrCatchupEpgStartAt ?? null
  );
  const catchupEndLabel = formatDispatcharrCatchupClock(session.dispatcharrCatchupEpgEndAt ?? null);

  return (
    <>
      <ServerColorAccent
        serverId={session.serverId}
        onClick={onClick}
        className={cn(
          'group animate-fade-in bg-card card-hover relative overflow-hidden rounded-xl border',
          onClick && 'cursor-pointer'
        )}
      >
        {/* Background with poster blur */}
        {posterUrl && (
          <div
            className="absolute inset-0 bg-cover bg-center opacity-20 blur-xl"
            style={{ backgroundImage: `url(${posterUrl})` }}
          />
        )}

        {/* Content */}
        <div className="relative flex gap-4 p-4">
          {/* Poster */}
          <div
            data-testid="card-artwork"
            className={cn(
              'relative h-28 w-20 flex-shrink-0',
              !posterUrl && 'bg-muted overflow-hidden rounded-lg shadow-lg'
            )}
          >
            {posterUrl ? (
              <div className="absolute inset-0 flex items-center justify-center">
                {/* Keep the playback icon centered on the image's actual aspect ratio. */}
                <div className="relative max-h-full max-w-full overflow-visible">
                  <img
                    src={posterUrl}
                    alt={title}
                    className={cn(
                      // Dim source colors directly, preserving alpha at antialiased logo edges.
                      // A separate alpha mask leaves these pixels too bright during hover scaling.
                      'block h-auto max-h-28 w-auto max-w-20 transition-[filter]',
                      isPaused ? 'brightness-50' : 'group-hover:brightness-50',
                      (session.mediaType !== 'live' || session.server.type === 'channels_dvr') &&
                        'rounded-lg'
                    )}
                    loading="lazy"
                  />
                  {/* No overflow clipping: a tiny source must not crop the fixed-size control. */}
                  <PlaybackOverlay isPaused={isPaused} />
                </div>
              </div>
            ) : (
              <>
                <div className="flex h-full w-full items-center justify-center">
                  <Server className="text-muted-foreground h-8 w-8" />
                </div>
                <PlaybackOverlay isPaused={isPaused} />
              </>
            )}
          </div>

          {/* Info */}
          <div className="flex min-w-0 flex-1 flex-col justify-between">
            {/* Top row: User and badges */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <AvatarWithProfile
                  serverId={session.serverId}
                  profile={session.nonMainProfile}
                  initials="two"
                >
                  <Avatar className="border-background h-7 w-7 shrink-0 border-2 shadow">
                    <AvatarImage src={avatarUrl} alt={displayName} />
                    <AvatarFallback className="text-xs">
                      {/* Channels DVR "users" are devices with no picture: show the device maker's logo */}
                      {isChannelsDvr ? (
                        <DeviceBrandIcon
                          platform={session.platform}
                          device={session.device}
                          product={session.product}
                          className="h-3.5 w-3.5"
                        />
                      ) : (
                        displayName.slice(0, 2).toUpperCase()
                      )}
                    </AvatarFallback>
                  </Avatar>
                </AvatarWithProfile>
                <span className="truncate text-sm font-medium" title={displayName}>
                  {displayName}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-0.5">
                {isDispatcharrCatchup && (
                  <div
                    className="focus:ring-ring inline-flex h-6 w-6 items-center justify-center rounded-full border border-transparent bg-blue-500/15 p-0 text-xs font-semibold text-blue-600 transition-colors focus:ring-2 focus:ring-offset-2 focus:outline-none dark:text-blue-400"
                    title="Catch-up"
                    data-testid="catchup-badge"
                  >
                    <CatchupIcon className="h-3.5 w-3.5" />
                  </div>
                )}

                {/* Quality badge - icon only with tooltip */}
                {(() => {
                  const { decision, Icon, variant, isHwTranscode, isBurnIn } =
                    playbackBadge(session);
                  const label = isHwTranscode
                    ? t('playback.hwTranscode')
                    : t(PLAYBACK_DECISION_LABEL_KEYS[decision]);

                  return (
                    <span
                      className={cn(
                        'relative flex h-6 w-6 items-center justify-center',
                        variant === 'warning' ? 'text-warning' : 'text-success'
                      )}
                      data-testid="quality-badge"
                      title={isBurnIn ? `${label} · ${t('playback.burnIn')}` : label}
                    >
                      <Icon className="h-4 w-4" />
                      {isBurnIn && (
                        <span className="bg-card absolute -right-1 -bottom-1 flex h-3.5 w-3.5 items-center justify-center rounded-full">
                          <Subtitles className="text-warning h-2.5 w-2.5" />
                        </span>
                      )}
                    </span>
                  );
                })()}

                {/* Device icon - names the client on hover, like the quality badge */}
                <div
                  className="flex h-6 w-6 items-center justify-center"
                  title={deviceName ?? undefined}
                  data-testid="device-badge"
                >
                  <DeviceIcon session={session} className="text-muted-foreground h-4 w-4" />
                </div>

                {/* Terminate button - admin/owner only */}
                {canTerminate &&
                  (stopRefused ? (
                    <span title={t('settings:servers.cannotStopStreams')}>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground pointer-events-none h-6 w-6"
                        aria-label={t('settings:servers.cannotStopStreams')}
                        disabled
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </span>
                  ) : (
                    <Button
                      variant="ghost"
                      size="icon"
                      className={cn(
                        'text-muted-foreground hover:bg-destructive/10 hover:text-destructive h-6 w-6',
                        isPending && 'cursor-not-allowed opacity-50 hover:bg-transparent'
                      )}
                      aria-disabled={isPending || undefined}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isChannelsWeb) {
                          toast.error(webNotPossible);
                          return;
                        }
                        if (isProxiedChannels) {
                          toast.error(proxiedNotPossible);
                          return;
                        }
                        if (isRemoteChannels) {
                          toast.error(remoteNotPossible);
                          return;
                        }
                        if (isPending) {
                          toast.info(pendingNotYet);
                          return;
                        }
                        setShowTerminateDialog(true);
                      }}
                      title={
                        isChannelsWeb
                          ? webNotPossible
                          : isProxiedChannels
                            ? proxiedNotPossible
                            : isRemoteChannels
                              ? remoteNotPossible
                              : isPending
                                ? pendingNotYet
                                : t('pages:terminateStream.title')
                      }
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  ))}
              </div>
            </div>

            {/* Middle: Title */}
            <div className="mt-2">
              <h3 className="truncate text-sm leading-tight font-semibold">
                <MediaPageLink to={mediaLinks.title}>{title}</MediaPageLink>
              </h3>
              {subtitle && (
                <p className="text-muted-foreground mt-0.5 truncate text-xs">
                  <MediaPageLink to={mediaLinks.subtitle}>{subtitle}</MediaPageLink>
                </p>
              )}
            </div>

            {/* Bottom: Progress */}
            <div className="mt-3 space-y-1">
              <Progress
                value={progressPercent}
                buffered={getBufferedPercent(session)}
                className="h-1.5"
              />
              <div className="text-muted-foreground flex justify-between gap-2 text-xs tabular-nums">
                <span className="shrink-0">
                  {isDispatcharrCatchup ? catchupStartLabel : formatDuration(estimatedProgressMs)}
                </span>
                <span
                  className="min-w-0 truncate"
                  title={
                    isPaused || session.buffering
                      ? dispatcharrStateLabel
                      : (dispatcharrLiveLabel ?? undefined)
                  }
                >
                  {isDispatcharrCatchup ? (
                    catchupEndLabel
                  ) : isPaused || session.buffering ? (
                    <span className="text-warning font-medium">{dispatcharrStateLabel}</span>
                  ) : dispatcharrLiveLabel ? (
                    dispatcharrLiveLabel
                  ) : remaining ? (
                    <TooltipProvider delayDuration={100}>
                      <Tooltip
                        onOpenChange={(open) => {
                          if (open) setEndsAt(Date.now() + remaining);
                        }}
                      >
                        <TooltipTrigger asChild>
                          <span>-{formatDuration(remaining)}</span>
                        </TooltipTrigger>
                        {endsAt !== null && (
                          <TooltipContent>
                            {t('playback.endsAt', {
                              time: formatDate(endsAt, { hour: 'numeric', minute: '2-digit' }),
                            })}
                          </TooltipContent>
                        )}
                      </Tooltip>
                    </TooltipProvider>
                  ) : (
                    formatDuration(session.totalDurationMs)
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Location/Quality footer */}
        <div className="bg-muted/50 text-muted-foreground relative flex items-center justify-between gap-2 border-t px-4 py-2 text-xs">
          <span className="flex min-w-0 items-center gap-3">
            {/* A long name gives way before the location does. On a phone its button takes in the
                footer's lower edge and the room above, since the card cuts off the rest. */}
            {isMultiServer && session.server && (
              <span className="flex shrink-0 has-[button]:-my-0.5 has-[button]:min-w-24 has-[button]:shrink-[9] max-md:has-[button]:my-0 max-md:[&_button]:-mt-5 max-md:[&_button]:-mb-2 max-md:[&_button]:items-end max-md:[&_button]:pb-2">
                <ServerName label plain server={{ name: session.server.name, color: null }} />
              </span>
            )}
            <span className="truncate">
              {formatLocationCompact(session.geoCity, session.geoRegion, session.geoCountry) ??
                t('pages:dashboard.unknownLocation')}
            </span>
            <LocalBadge isLocal={session.isLocal} country={session.geoCountry} />
          </span>
          <span className="flex-shrink-0">
            {session.quality ?? t('pages:dashboard.unknownQuality')}
          </span>
        </div>
      </ServerColorAccent>

      {/* Terminate confirmation dialog */}
      <TerminateSessionDialog
        open={showTerminateDialog}
        onOpenChange={setShowTerminateDialog}
        sessionId={session.id}
        mediaTitle={title}
        name={displayName}
        showMessageField={!isChannelsDvr}
        targetIsDevice={isChannelsDvr}
      />
    </>
  );
}
