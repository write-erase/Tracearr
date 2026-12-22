import type {
  ActiveSession,
  NotificationEventType,
  ServerType,
  NewsletterSendTrigger,
  NotificationPriority,
  ViolationWithDetails,
  JellyfinEmbyServerType,
} from '@tracearr/shared';
import type { MediaQuality } from '../automations/types.js';
import type { LineupSourceChange } from '../mediaServer/channelsDvr/lineup.js';

/** The SSE fallback's down timer holds only the name and id, so the type is optional. */
export interface ServerEventPayload {
  serverName: string;
  serverId: string;
  serverType?: ServerType;
}

/** One library item, flat, with `to` holding the quality it ends the sync at. */
export interface MediaEventPayload {
  serverId: string;
  serverName: string;
  serverType: string;
  libraryItemId: string;
  ratingKey: string;
  /** Canonical media id, which is what Tracearr's own media page is keyed by. */
  mediaId: string | null;
  title: string;
  /** The show or artist an episode or track belongs to; null for anything standalone. */
  grandparentTitle: string | null;
  /** The season or album. On a season row this holds the show instead, which is what names it. */
  parentTitle: string | null;
  grandparentRatingKey: string | null;
  parentRatingKey: string | null;
  /** Season number on an episode or a season; null elsewhere. */
  parentIndex: number | null;
  /** Episode or track number; null elsewhere. */
  itemIndex: number | null;
  mediaType: string;
  year: number | null;
  imdbId: string | null;
  tmdbId: number | null;
  tvdbId: number | null;
  thumbPath: string | null;
  libraryName: string;
  to: MediaQuality;
  /** Set on a season that swallowed the episodes added under it, and on a merged batch. */
  addedEpisodeCount?: number;
  /** Set only on a merged batch: its episode numbers, sorted, and its season's media id. */
  addedEpisodeNumbers?: number[];
  seasonMediaId?: string | null;
}

export interface MediaUpgradedPayload extends MediaEventPayload {
  from: MediaQuality;
  changed: (keyof MediaQuality)[];
}

/**
 * The account and device a first-seen device announces. 2.1's field names are kept so a
 * webhook written against it still parses; `product` and the session fields are new.
 */
export interface NewDevicePayload {
  serverId: string;
  serverName: string;
  serverType: string;
  serverUserId: string;
  sessionId: string;
  /** identityName ?? username, as 2.1 sent it. */
  userName: string;
  username: string;
  identityName: string | null;
  mediaTitle: string;
  mediaType: string;
  deviceName: string;
  platform: string | null;
  product: string | null;
  location: string | null;
}

export interface TrustChangedPayload {
  serverId: string;
  serverName: string;
  serverType: string;
  serverUserId: string;
  userName: string;
  username: string;
  identityName: string | null;
  previousScore: number;
  newScore: number;
  reason: string | null;
}

/** What a finished newsletter send announces; test sends and skipped windows announce nothing. */
export interface NewsletterSendPayload {
  newsletterId: string;
  sendId: string;
  name: string;
  outcome: 'sent' | 'partial' | 'failed';
  trigger: NewsletterSendTrigger;
  recipientCount: number;
  itemCounts: Record<string, number>;
  error: string | null;
  windowStart: string;
  windowEnd: string;
  /** The newsletter's History tab under the external URL; null when none is set. */
  historyUrl: string | null;
}

/** One upcoming recording in a tuner conflict (fork). */
export interface DvrConflictRecording {
  jobId: string;
  title: string;
  channel: string | null;
  /** ISO time the recording starts, padding included */
  startsAt: string;
}

/** A source's upcoming recordings that, at some moment, need more tuners than it has (fork). */
export interface DvrSourceConflict {
  /** The source's name, as Channels shows it */
  source: string;
  tuners: number;
  /** The most recordings that overlap at once on the source */
  overlapping: number;
  /** Every recording in conflict on the source, soonest first */
  recordings: DvrConflictRecording[];
}

/** A Dispatcharr M3U account and its provider connections (fork). */
export interface DispatcharrProviderSubject {
  id: number;
  name: string;
  inUse: number;
  limit: number;
}

/**
 * What a Channels DVR alert says; which fields are set follows the kind. The fork's Dispatcharr
 * alert (provider_full) rides on the same notification type rather than adding a second one.
 */
export interface DvrAlertPayload {
  serverId: string;
  serverName: string;
  serverType: string;
  kind:
    | 'recording_failed'
    | 'recording_resumed'
    | 'recording_glitch'
    | 'recording_missed'
    | 'recording_started'
    | 'recording_completed'
    | 'disk_low'
    | 'disk_ok'
    | 'lineup_changed'
    | 'tuner_conflict'
    | 'provider_full';
  /** Recording alerts */
  jobId: string | null;
  recordingTitle: string | null;
  channel: string | null;
  error: string | null;
  /** Disk alerts */
  freeBytes: number | null;
  totalBytes: number | null;
  freePercent: number | null;
  /** The alert threshold that crossed, in percent */
  thresholdPercent: number | null;
  /** Lineup alerts: what changed, per source */
  lineup: LineupSourceChange[] | null;
  /** Tuner conflict alerts: per source, the recordings in conflict */
  conflicts: DvrSourceConflict[] | null;
  /** Dispatcharr provider alerts: the account that's full */
  provider: DispatcharrProviderSubject | null;
}

export type NotificationEvent =
  | { type: 'violation'; payload: ViolationWithDetails }
  | { type: 'session_started'; payload: ActiveSession }
  | { type: 'session_stopped'; payload: ActiveSession }
  | { type: 'server_down'; payload: ServerEventPayload }
  | { type: 'server_up'; payload: ServerEventPayload }
  | {
      type: 'plugin_update_available';
      payload: {
        serverId: string;
        serverName: string;
        serverType: JellyfinEmbyServerType | 'dispatcharr';
        installedVersion: string | null;
        latestVersion: string;
        downloadUrl: string;
      };
    }
  | {
      type: 'server_update_available';
      payload: {
        serverId: string;
        serverName: string;
        serverType: string;
        installedVersion: string;
        latestVersion: string;
        releaseUrl: string;
      };
    }
  | {
      type: 'tracearr_update_available';
      payload: { current: string; latest: string; releaseUrl: string };
    }
  | { type: 'media_added'; payload: MediaEventPayload }
  | { type: 'media_upgraded'; payload: MediaUpgradedPayload }
  | { type: 'new_device'; payload: NewDevicePayload }
  | { type: 'trust_score_changed'; payload: TrustChangedPayload }
  | { type: 'newsletter_send'; payload: NewsletterSendPayload }
  | { type: 'dvr_alert'; payload: DvrAlertPayload };

/** Producers keep their discriminators; rows and the UI use NotificationEventType names. */
export const JOB_TYPE_TO_EVENT_TYPE: Record<NotificationEvent['type'], NotificationEventType> = {
  violation: 'violation_detected',
  session_started: 'stream_started',
  session_stopped: 'stream_stopped',
  server_down: 'server_down',
  server_up: 'server_up',
  plugin_update_available: 'plugin_update_available',
  server_update_available: 'server_update_available',
  tracearr_update_available: 'tracearr_update_available',
  media_added: 'media_added',
  media_upgraded: 'media_upgraded',
  new_device: 'new_device',
  trust_score_changed: 'trust_score_changed',
  newsletter_send: 'newsletter_send',
  dvr_alert: 'dvr_alert',
};

export function eventTypeOf(event: NotificationEvent): NotificationEventType {
  return JOB_TYPE_TO_EVENT_TYPE[event.type];
}

/**
 * An automation's send names itself and may override the text with templates; system
 * events are formatted per type from the payload. `defaultBody` is text Tracearr wrote,
 * used when the send has no body, and is never parsed as a template.
 */
export type NotificationSource =
  | { kind: 'system' }
  | {
      kind: 'automation';
      automationId: string;
      automationName: string;
      title?: string;
      body?: string;
      defaultBody?: string;
      priority?: NotificationPriority;
    };
