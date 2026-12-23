import type {
  EngineAutomation,
  ServerType,
  Session,
  TriggerType as CatalogTriggerType,
  ViolationSeverity,
  JellyfinEmbyServerType,
} from '@tracearr/shared';
import type { db } from '../../../db/client.js';
import type { sessions } from '../../../db/schema.js';
import type { ActionResult } from '../executors/index.js';
import type { MediaQuality, MediaSubject } from '../types.js';
import type { ViolationInsertResult } from '../../../jobs/poller/violations.js';
import type {
  DispatcharrProviderSubject,
  DvrSourceConflict,
  NewsletterSendPayload,
} from '../../notifications/events.js';
import type { LineupSourceChange } from '../../mediaServer/channelsDvr/lineup.js';

export type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type SessionRow = typeof sessions.$inferSelect;

/** The catalog plus the three types that only cancel wakes and are never stored on an automation. */
export type TriggerType =
  CatalogTriggerType | 'session.resumed' | 'session.media_changed' | 'session.ended';

/** What every producer already holds about the server; matches SessionCreationInput['server']. */
export interface EvaluationServer {
  id: string;
  name: string;
  type: ServerType;
}

/** What every producer already holds about the account; matches SessionCreationInput['serverUser']. */
export interface EvaluationServerUser {
  id: string;
  userId: string;
  username: string;
  thumbUrl: string | null;
  identityName: string | null;
  trustScore: number;
  lastActivityAt: Date | null;
  createdAt: Date;
  identityServerUserIds: string[];
}

export interface PauseData {
  lastPausedAt: Date | null;
  pausedDurationMs: number;
}

interface BaseEvent {
  at: Date;
}

interface SessionEventBase extends BaseEvent {
  server: EvaluationServer;
  serverUser: EvaluationServerUser;
  session: Session;
}

export interface SessionStartedEvent extends SessionEventBase {
  type: 'session.started';
}

/** First sight of a new playback, before the confirmation delay persists it. */
export interface SessionFirstSeenEvent extends SessionEventBase {
  type: 'session.first_seen';
}

export interface SessionTranscodeChangedEvent extends SessionEventBase {
  type: 'session.transcode_changed';
  previous: { videoDecision: string | null; audioDecision: string | null };
  next: { videoDecision: string | null; audioDecision: string | null };
}

export interface SessionPausedEvent extends SessionEventBase {
  type: 'session.paused';
  pauseData: PauseData;
}

export interface SessionHeldForEvent extends SessionEventBase {
  type: 'session.held_for';
  pauseData: PauseData;
  heldMinutes: number;
  /** The held_for node whose crossing armed this wake; absent for a compound-rule recheck. */
  triggerNodeId?: string;
}

export interface SessionPlayedForEvent extends SessionEventBase {
  type: 'session.played_for';
  /** The rule this firing is for, and the only one that evaluates: rules made from one template share node ids. */
  ruleId: string;
  /** The node this firing is for. */
  triggerNodeId: string;
  playedMinutes: number;
  /** When the count that reached the node's minutes started. */
  countStartedAt: Date;
}

/** The tick that crossed the watched threshold set for its media type; the row's flag keeps it to one per session. */
export interface SessionWatchedEvent extends SessionEventBase {
  type: 'session.watched';
}

/** Wake cancellations carry ids and no evaluation inputs. */
interface SessionRefBase extends BaseEvent {
  sessionId: string;
  serverId: string;
}

export interface SessionResumedEvent extends SessionRefBase {
  type: 'session.resumed';
}

export interface SessionMediaChangedEvent extends SessionRefBase {
  type: 'session.media_changed';
}

/**
 * Why a row was stopped. The two continuations keep playing under a new row, so they
 * cancel the wake but end no stream.
 */
export type SessionStopReason = 'ended' | 'quality_change' | 'media_change';

/** The ref twin of session.stopped: every stop cancels wakes, so this one never pays for a context. */
export interface SessionEndedEvent extends SessionRefBase {
  type: 'session.ended';
}

export type SessionRefEvent = SessionResumedEvent | SessionMediaChangedEvent | SessionEndedEvent;

export interface SessionStoppedEvent extends SessionEventBase {
  type: 'session.stopped';
  durationMs: number;
}

export interface AccountInactiveForEvent extends BaseEvent {
  type: 'account.inactive_for';
  server: EvaluationServer;
  serverUser: EvaluationServerUser;
  session: null;
}

/** The session that announced the device is the one it fires on, so it carries every session field. */
export interface AccountNewDeviceEvent extends SessionEventBase {
  type: 'account.new_device';
  device: {
    name: string;
    platform: string | null;
    product: string | null;
    location: string | null;
  };
}

export interface AccountTrustChangedEvent extends BaseEvent {
  type: 'account.trust_changed';
  server: EvaluationServer;
  serverUser: EvaluationServerUser;
  session: null;
  previous: number;
  next: number;
  /** The automation that moved it, or how an owner did; null when the writer named none. */
  reason: string | null;
}

export interface AccountMediaDownloadedEvent extends BaseEvent {
  type: 'account.media_downloaded';
  server: EvaluationServer;
  serverUser: EvaluationServerUser;
  session: null;
  download: {
    title: string;
    app: string | null;
    device: string | null;
    /** Across the person's accounts on every server, and on this event's server alone. */
    last24h: number;
    last24hOnServer: number;
  };
}

interface MediaEventBase extends BaseEvent {
  server: EvaluationServer;
  media: MediaSubject;
}

export interface MediaAddedEvent extends MediaEventBase {
  type: 'media.added';
}

export interface MediaUpgradedEvent extends MediaEventBase {
  type: 'media.upgraded';
  /** The signature before the sync, and the fields of it that moved. */
  from: MediaQuality;
  changed: (keyof MediaQuality)[];
}

export interface ServerDownEvent extends BaseEvent {
  type: 'server.down';
  server: EvaluationServer;
}

export interface ServerUpEvent extends BaseEvent {
  type: 'server.up';
  server: EvaluationServer;
}

export interface PluginUpdateEvent extends BaseEvent {
  type: 'plugin.update_available';
  /** Dispatcharr's metrics plugin updates too (fork) */
  server: EvaluationServer & { type: JellyfinEmbyServerType | 'dispatcharr' };
  installedVersion: string | null;
  latestVersion: string;
  downloadUrl: string;
}

export interface ServerUpdateEvent extends BaseEvent {
  type: 'server.update_available';
  server: EvaluationServer;
  installedVersion: string;
  latestVersion: string;
  releaseUrl: string;
}

/** The Channels DVR recording an alert is about, as the DVR's job list names it. */
export interface DvrRecordingSubject {
  jobId: string;
  title: string;
  channel: string | null;
  /** Why it failed, tidied for people; null when Channels gave no reason. */
  error: string | null;
}

export interface DvrRecordingFailedEvent extends BaseEvent {
  type: 'dvr.recording_failed';
  server: EvaluationServer;
  recording: DvrRecordingSubject;
}

export interface DvrRecordingResumedEvent extends BaseEvent {
  type: 'dvr.recording_resumed';
  server: EvaluationServer;
  recording: DvrRecordingSubject;
}

export interface DvrRecordingGlitchEvent extends BaseEvent {
  type: 'dvr.recording_glitch';
  server: EvaluationServer;
  recording: DvrRecordingSubject;
}

/** A scheduled recording that should be recording by now and isn't. */
export interface DvrRecordingMissedEvent extends BaseEvent {
  type: 'dvr.recording_missed';
  server: EvaluationServer;
  recording: DvrRecordingSubject;
}

export interface DvrRecordingStartedEvent extends BaseEvent {
  type: 'dvr.recording_started';
  server: EvaluationServer;
  recording: DvrRecordingSubject;
}

/** A recording stopped at the end of its airing (not cancelled or failed). */
export interface DvrRecordingCompletedEvent extends BaseEvent {
  type: 'dvr.recording_completed';
  server: EvaluationServer;
  recording: DvrRecordingSubject;
}

/** Recording space at one check, and the thresholds it just crossed. */
export interface DvrDiskState {
  freeBytes: number;
  totalBytes: number;
  freePercent: number;
}

/**
 * A disk event names the thresholds (percent) that crossed at this check, so each
 * automation fires once per crossing at its own threshold. The producer holds the
 * per-threshold state, with a one-point margin before space counts as OK again.
 */
export interface DvrDiskLowEvent extends BaseEvent {
  type: 'dvr.disk_low';
  server: EvaluationServer;
  disk: DvrDiskState;
  crossed: number[];
}

export interface DvrDiskOkEvent extends BaseEvent {
  type: 'dvr.disk_ok';
  server: EvaluationServer;
  disk: DvrDiskState;
  crossed: number[];
}

/** A Channels DVR lineup changed since the last check; one event covers every source that did. */
export interface DvrLineupChangedEvent extends BaseEvent {
  type: 'dvr.lineup_changed';
  server: EvaluationServer;
  changes: LineupSourceChange[];
}

/**
 * Upcoming Channels DVR recordings that need more tuners than their source has (fork). One
 * event per check names every source that gained a recording in conflict since the last one.
 */
export interface DvrTunerConflictEvent extends BaseEvent {
  type: 'dvr.tuner_conflict';
  server: EvaluationServer;
  conflicts: DvrSourceConflict[];
}

/** A Dispatcharr M3U account has every provider connection in use (fork). */
export interface DispatcharrProviderFullEvent extends BaseEvent {
  type: 'dispatcharr.provider_full';
  server: EvaluationServer;
  provider: DispatcharrProviderSubject;
}

export interface TracearrUpdateEvent extends BaseEvent {
  type: 'tracearr.update_available';
  current: string;
  latest: string;
  releaseUrl: string;
}

export interface NewsletterSentEvent extends BaseEvent, NewsletterSendPayload {
  type: 'newsletter.sent';
}

export interface NewsletterFailedEvent extends BaseEvent, NewsletterSendPayload {
  type: 'newsletter.failed';
}

export type RuleEvent =
  | SessionStartedEvent
  | SessionFirstSeenEvent
  | SessionTranscodeChangedEvent
  | SessionPausedEvent
  | SessionHeldForEvent
  | SessionPlayedForEvent
  | SessionWatchedEvent
  | SessionStoppedEvent
  | SessionRefEvent
  | AccountInactiveForEvent
  | AccountNewDeviceEvent
  | AccountTrustChangedEvent
  | AccountMediaDownloadedEvent
  | MediaAddedEvent
  | MediaUpgradedEvent
  | ServerDownEvent
  | ServerUpEvent
  | PluginUpdateEvent
  | ServerUpdateEvent
  | DvrRecordingFailedEvent
  | DvrRecordingResumedEvent
  | DvrRecordingGlitchEvent
  | DvrRecordingMissedEvent
  | DvrRecordingStartedEvent
  | DvrRecordingCompletedEvent
  | DvrDiskLowEvent
  | DvrDiskOkEvent
  | DvrLineupChangedEvent
  | DvrTunerConflictEvent
  | DispatcharrProviderFullEvent
  | TracearrUpdateEvent
  | NewsletterSentEvent
  | NewsletterFailedEvent;

/** Distributes over the event union by member, which keeps a Subscriber<T> assignable to Subscriber<TriggerType>. */
export type EventOf<T extends TriggerType> = RuleEvent extends infer E
  ? E extends { type: TriggerType }
    ? T extends E['type']
      ? E
      : never
    : never
  : never;

/** Tick-scoped, in-process; passed alongside the event, never part of it. Arrays are by reference. */
export interface EvaluationInputs {
  activeAutomations: EngineAutomation[];
  activeSessions: Session[];
  recentSessions: Session[];
  identityServerUserIds?: string[];
}

export interface DispatchOptions {
  /** Evaluate and record inside the caller's transaction (create path). Errors propagate. */
  tx?: DbTx;
  /** Return the act step as a closure instead of running it (create path). */
  deferActions?: boolean;
}

export interface SubscriberResult {
  violations: ViolationInsertResult[];
  deferredActions?: () => Promise<ActionResult[]>;
}

export type Subscriber<T extends TriggerType> = (
  event: EventOf<T>,
  inputs: EvaluationInputs | undefined,
  opts: DispatchOptions
) => Promise<SubscriberResult | void>;

export interface SubscriberOutcome {
  subscriber: string;
  ok: boolean;
  error?: unknown;
}

export interface DispatchResult {
  violations: ViolationInsertResult[];
  deferredActions?: () => Promise<ActionResult[]>;
  outcomes: SubscriberOutcome[];
}

export type { ViolationSeverity };
