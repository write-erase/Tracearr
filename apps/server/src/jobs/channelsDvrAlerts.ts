/**
 * Channels DVR alerts: once a minute on the leader, read each Channels DVR server's jobs,
 * recordings in progress and disk space, and turn changes into automation triggers.
 *
 * - dvr.recording_failed: a job's `Failed` flag turns on (Channels gave up on the stream).
 * - dvr.recording_resumed: a failed job is recording again (Channels retries on its own).
 * - dvr.recording_glitch: a recording in progress is marked corrupted (the stream dropped
 *   and Channels reconnected, leaving a gap).
 * - dvr.recording_started / dvr.recording_completed: a recording begins, or stops at the end of
 *   its airing. A failed recording coming back is a resume, not a start; one that stops early
 *   (cancelled, or failing) isn't reported as completed.
 * - dvr.recording_missed: a scheduled recording is past its start (plus a grace period),
 *   isn't skipped or flagged failed, has no file and isn't recording, on two checks in a row.
 * - dvr.disk_low / dvr.disk_ok: free space crosses an enabled alert's threshold, with a
 *   one-point margin before it counts as OK again.
 * - dvr.lineup_changed: every 30 minutes, channels added, removed, renamed or moved in a
 *   source's lineup (Virtual Channels left out).
 * - dvr.tuner_conflict (fork): every 5 minutes, upcoming recordings that need more tuners than
 *   their source has, once per recording until its conflict clears. Only read while an
 *   automation listens; the recordings already reported are kept in Redis.
 *
 * Recording and disk state live in memory. Recording state is learned silently on the first
 * check after a start, so a restart doesn't repeat old failures; disk thresholds start "OK",
 * so an alert created while space is already low fires on its first check. The last lineup is
 * kept in Redis, so a change made while Tracearr was down is still reported; the very first
 * read is only stored.
 */

import { REDIS_KEYS, type ServerType } from '@tracearr/shared';
import { getRedis } from '../lib/redisShared.js';
import {
  dispatchDvrDisk,
  dispatchDvrLineup,
  dispatchDvrRecording,
  dispatchDvrTunerConflict,
  dvrDiskThresholds,
  serverListens,
} from '../services/automations/events/producers.js';
import type { DvrSourceConflict } from '../services/notifications/events.js';
import type { EvaluationServer } from '../services/automations/events/types.js';
import { liveServers } from '../services/liveServers.js';
import { ChannelsDvrClient } from '../services/mediaServer/channelsDvr/client.js';
import {
  diskFreePercent,
  tidyDvrError,
  type ChannelsDvrJobStatus,
} from '../services/mediaServer/channelsDvr/jobs.js';
import {
  diffLineups,
  lineupChangeCount,
  type LineupSource,
  type LineupSourceChange,
} from '../services/mediaServer/channelsDvr/lineup.js';
import { createLogger } from '../utils/logger.js';
import { startPeriodic, type PeriodicTimers } from '../utils/periodic.js';

const logger = createLogger('ChannelsDvrAlerts');

const CHECK_INTERVAL_MS = 60_000;
const INITIAL_DELAY_MS = 20_000;
/** Space must climb this many points above a threshold before it counts as OK again. */
const DISK_RECOVERY_MARGIN = 1;
/** A recording that stops this close to its airing's end counts as completed. */
const COMPLETED_SLACK_MS = 60_000;
/** How long after an airing starts a recording may take to begin before it counts as missed. */
const MISSED_GRACE_MS = 2 * 60_000;
/** Lineups change rarely, and /devices lists every channel, so they're read less often. */
const LINEUP_INTERVAL_MS = 30 * 60_000;
/** Conflicts are about recordings ahead, and /devices lists every channel, so every 5 minutes. */
const CONFLICT_INTERVAL_MS = 5 * 60_000;

type DiskLevel = 'low' | 'ok';

export interface ServerAlertState {
  seeded: boolean;
  /** Jobs we've reported as failed and not yet seen finish */
  failedJobs: Set<string>;
  /**
   * Failed jobs we've since seen recording again. Channels keeps a job's Failed flag on after it
   * retries, so the flag can't say a job recovered or failed a second time; recording can.
   */
  resumedJobs: Set<string>;
  corruptedFiles: Set<string>;
  /** Jobs recording at the last check, as they were then, so one that finishes and leaves the
   *  job list can still be named */
  recordingNow: Map<string, ChannelsDvrJobStatus>;
  /** Jobs that looked missed at the last check; reported if they still do at the next */
  missedCandidates: Set<string>;
  /** Jobs we've reported as missed */
  missedJobs: Set<string>;
  diskLevels: Map<number, DiskLevel>;
  /** When the lineup was last read; 0 until the first read */
  lineupCheckedAt: number;
  /** When tuner conflicts were last checked; 0 until the first check */
  conflictsCheckedAt: number;
}

const states = new Map<string, ServerAlertState>();
let timers: PeriodicTimers | null = null;

export function _resetChannelsDvrAlertStateForTests(): void {
  states.clear();
}

function stateFor(serverId: string): ServerAlertState {
  return states.getOrInsertComputed(serverId, () => ({
    seeded: false,
    failedJobs: new Set(),
    resumedJobs: new Set(),
    corruptedFiles: new Set(),
    recordingNow: new Map(),
    missedCandidates: new Set(),
    missedJobs: new Set(),
    diskLevels: new Map(),
    lineupCheckedAt: 0,
    conflictsCheckedAt: 0,
  }));
}

/** What changed in the recordings since the last check. */
export function recordingChanges(
  state: ServerAlertState,
  snapshot: { jobs: ChannelsDvrJobStatus[]; recordingJobIds: string[]; corruptedFileIds: string[] },
  now: number = Date.now()
): {
  failed: ChannelsDvrJobStatus[];
  resumed: ChannelsDvrJobStatus[];
  glitched: ChannelsDvrJobStatus[];
  missed: ChannelsDvrJobStatus[];
  started: ChannelsDvrJobStatus[];
  completed: ChannelsDvrJobStatus[];
} {
  const byId = new Map(snapshot.jobs.map((job) => [job.id, job]));
  const failedNow = new Set(snapshot.jobs.filter((job) => job.failed).map((job) => job.id));
  const recording = new Set(snapshot.recordingJobIds);
  // Recording now, named from the job list, or from the last check for one the list has dropped.
  const recordingNow = new Map<string, ChannelsDvrJobStatus>();
  for (const id of recording) {
    const job = byId.get(id) ?? state.recordingNow.get(id);
    if (job) recordingNow.set(id, job);
  }

  if (!state.seeded) {
    state.seeded = true;
    state.failedJobs = failedNow;
    // A failed job already recording again when we start has resumed; don't report it as failed
    // the moment it stops.
    state.resumedJobs = new Set([...failedNow].filter((id) => recording.has(id)));
    state.corruptedFiles = new Set(snapshot.corruptedFileIds);
    state.recordingNow = recordingNow;
    // Already missed when we start: it may have been reported before the restart.
    state.missedJobs = new Set(
      snapshot.jobs.filter((job) => looksMissed(job, recording, now)).map((job) => job.id)
    );
    return { failed: [], resumed: [], glitched: [], missed: [], started: [], completed: [] };
  }

  // Failed: newly flagged, or flagged again after we saw it resume and it stopped recording before
  // its airing ended (stopping at the end is just the recording finishing).
  const stoppedEarly = (job: ChannelsDvrJobStatus) =>
    !recording.has(job.id) && job.endsAt !== null && now < job.endsAt;
  const failed = snapshot.jobs.filter(
    (job) =>
      job.failed &&
      (!state.failedJobs.has(job.id) || (state.resumedJobs.has(job.id) && stoppedEarly(job)))
  );
  for (const job of failed) {
    state.failedJobs.add(job.id);
    state.resumedJobs.delete(job.id);
  }

  // Completed: recording at the last check, stopped now, at the end of its airing. Read before the
  // failure bookkeeping below forgets jobs that have left the list.
  const failedIds = new Set(failed.map((job) => job.id));
  const completed: ChannelsDvrJobStatus[] = [];
  for (const [id, last] of state.recordingNow) {
    if (recording.has(id) || failedIds.has(id)) continue;
    const job = byId.get(id) ?? last;
    // Stopped before the airing ended: cancelled, or about to be flagged failed.
    if (job.endsAt !== null && now < job.endsAt - COMPLETED_SLACK_MS) continue;
    completed.push(job);
  }

  // Started: recording now and not at the last check. A failed job recording again is a resume.
  const started = [...recordingNow.values()].filter(
    (job) => !state.recordingNow.has(job.id) && !state.failedJobs.has(job.id)
  );
  state.recordingNow = recordingNow;

  // Resumed: a job we reported as failed is recording again, whatever its Failed flag says.
  const resumed: ChannelsDvrJobStatus[] = [];
  for (const id of state.failedJobs) {
    const job = byId.get(id);
    if (!job) {
      // Finished or deleted: nothing more to say.
      state.failedJobs.delete(id);
      state.resumedJobs.delete(id);
    } else if (recording.has(id) && !state.resumedJobs.has(id)) {
      resumed.push(job);
      state.resumedJobs.add(id);
    } else if (!job.failed && !recording.has(id)) {
      // Flag cleared and not recording: it's settled, so a later failure counts as new.
      state.failedJobs.delete(id);
      state.resumedJobs.delete(id);
    }
  }

  const glitched: ChannelsDvrJobStatus[] = [];
  for (const fileId of snapshot.corruptedFileIds) {
    if (state.corruptedFiles.has(fileId)) continue;
    state.corruptedFiles.add(fileId);
    const job = snapshot.jobs.find((candidate) => candidate.fileId === fileId);
    if (job) glitched.push(job);
  }
  // Forget files whose job has gone, so the set doesn't grow forever.
  const liveFiles = new Set(snapshot.jobs.map((job) => job.fileId).filter(Boolean));
  for (const fileId of state.corruptedFiles) {
    if (!liveFiles.has(fileId)) state.corruptedFiles.delete(fileId);
  }

  // Missed: looked missed at the last check too, so a recording that's just slow to start, or
  // one scheduled mid-airing that Channels is about to start, isn't reported.
  const missed: ChannelsDvrJobStatus[] = [];
  const candidates = new Set<string>();
  for (const job of snapshot.jobs) {
    if (!looksMissed(job, recording, now) || state.missedJobs.has(job.id)) continue;
    if (state.missedCandidates.has(job.id)) {
      missed.push(job);
      state.missedJobs.add(job.id);
    } else {
      candidates.add(job.id);
    }
  }
  state.missedCandidates = candidates;
  for (const id of state.missedJobs) if (!byId.has(id)) state.missedJobs.delete(id);

  return { failed, resumed, glitched, missed, started, completed };
}

/**
 * A job that should be recording and isn't: its airing started more than the grace period ago
 * and hasn't ended, it isn't skipped or flagged failed (the failed alert covers that), it has
 * no file yet and it isn't in the activity feed.
 */
export function looksMissed(
  job: ChannelsDvrJobStatus,
  recording: Set<string>,
  now: number
): boolean {
  if (job.skipped || job.failed || job.fileId || recording.has(job.id)) return false;
  if (job.startsAt === null || job.endsAt === null) return false;
  return now >= job.startsAt + MISSED_GRACE_MS && now < job.endsAt;
}

/** Which thresholds crossed at this check, downwards and back up. */
export function diskCrossings(
  state: ServerAlertState,
  freePercent: number,
  thresholds: number[]
): { low: number[]; ok: number[] } {
  const low: number[] = [];
  const ok: number[] = [];
  for (const percent of thresholds) {
    const previous = state.diskLevels.get(percent) ?? 'ok';
    if (previous === 'ok' && freePercent < percent) {
      state.diskLevels.set(percent, 'low');
      low.push(percent);
    } else if (previous === 'low' && freePercent >= percent + DISK_RECOVERY_MARGIN) {
      state.diskLevels.set(percent, 'ok');
      ok.push(percent);
    } else {
      state.diskLevels.set(percent, previous);
    }
  }
  // A threshold no alert watches any more is forgotten.
  for (const percent of state.diskLevels.keys()) {
    if (!thresholds.includes(percent)) state.diskLevels.delete(percent);
  }
  return { low, ok };
}

function subject(job: ChannelsDvrJobStatus) {
  return { jobId: job.id, title: job.title, channel: job.channel, error: tidyDvrError(job.error) };
}

async function checkServer(server: EvaluationServer & { url: string }): Promise<void> {
  const client = new ChannelsDvrClient({ url: server.url, token: '' });
  const snapshot = await client.getAlertSnapshot();
  const state = stateFor(server.id);
  const evaluationServer: EvaluationServer = {
    id: server.id,
    name: server.name,
    type: server.type,
  };

  const { failed, resumed, glitched, missed, started, completed } = recordingChanges(
    state,
    snapshot
  );
  for (const job of failed) {
    logger.info(`${server.name}: recording failed: ${job.title}`);
    await dispatchDvrRecording('dvr.recording_failed', evaluationServer, subject(job));
  }
  for (const job of resumed) {
    logger.info(`${server.name}: recording resumed: ${job.title}`);
    await dispatchDvrRecording('dvr.recording_resumed', evaluationServer, subject(job));
  }
  for (const job of glitched) {
    logger.info(`${server.name}: recording glitch: ${job.title}`);
    await dispatchDvrRecording('dvr.recording_glitch', evaluationServer, subject(job));
  }
  for (const job of missed) {
    logger.info(`${server.name}: recording missed: ${job.title}`);
    await dispatchDvrRecording('dvr.recording_missed', evaluationServer, subject(job));
  }
  for (const job of started) {
    logger.debug(`${server.name}: recording started: ${job.title}`);
    await dispatchDvrRecording('dvr.recording_started', evaluationServer, subject(job));
  }
  for (const job of completed) {
    logger.debug(`${server.name}: recording completed: ${job.title}`);
    await dispatchDvrRecording('dvr.recording_completed', evaluationServer, {
      ...subject(job),
      error: null,
    });
  }

  await checkLineup(client, server, evaluationServer, state);
  await checkConflicts(client, server, evaluationServer, state);

  if (!snapshot.disk) return;
  const thresholds = await dvrDiskThresholds(server.id);
  const freePercent = diskFreePercent(snapshot.disk);
  const { low, ok } = diskCrossings(state, freePercent, thresholds);
  const disk = { ...snapshot.disk, freePercent };
  await dispatchDvrDisk('dvr.disk_low', evaluationServer, disk, low);
  await dispatchDvrDisk('dvr.disk_ok', evaluationServer, disk, ok);
}

/** Whether the lineup is due a read: the first check after a start, then every 30 minutes. */
export function lineupDue(state: ServerAlertState, now: number = Date.now()): boolean {
  return now - state.lineupCheckedAt >= LINEUP_INTERVAL_MS;
}

/** The stored lineup, or null when there's none yet or it can't be read. */
async function storedLineup(serverId: string): Promise<LineupSource[] | null> {
  const raw = await getRedis().get(REDIS_KEYS.CHANNELS_DVR_LINEUP(serverId));
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LineupSource[]) : null;
  } catch {
    return null;
  }
}

/**
 * The changes since the stored lineup, storing the new one. The first read is stored silently.
 * An empty read (Channels answering mid-restart, say) is ignored rather than reported as every
 * source going away.
 */
export async function lineupChanges(
  serverId: string,
  lineup: LineupSource[]
): Promise<LineupSourceChange[]> {
  if (lineup.length === 0) return [];
  const previous = await storedLineup(serverId);
  await getRedis().set(REDIS_KEYS.CHANNELS_DVR_LINEUP(serverId), JSON.stringify(lineup));
  return previous ? diffLineups(previous, lineup) : [];
}

async function checkLineup(
  client: ChannelsDvrClient,
  server: { id: string; name: string },
  evaluationServer: EvaluationServer,
  state: ServerAlertState
): Promise<void> {
  if (!lineupDue(state)) return;
  state.lineupCheckedAt = Date.now();
  try {
    const changes = await lineupChanges(server.id, await client.getLineups());
    if (changes.length === 0) return;
    const count = changes.reduce((sum, change) => sum + lineupChangeCount(change), 0);
    logger.info(
      `${server.name}: lineup changed (${count} channels across ${changes.length} sources)`
    );
    await dispatchDvrLineup(evaluationServer, changes);
  } catch (error) {
    // Tried again in 30 minutes; recordings and disk still get checked every minute.
    logger.debug(`${server.name}: lineup check failed`, { error });
  }
}

/**
 * The conflicts worth an alert (fork): sources with a recording that hasn't started yet and
 * wasn't in conflict at the last check, each listed with every recording in conflict on it. The
 * ids returned are all those in conflict now, so a conflict that clears and comes back is new.
 */
export function pickNewConflicts(
  reported: Set<string>,
  conflicts: DvrSourceConflict[],
  now: number = Date.now()
): { fresh: DvrSourceConflict[]; ids: string[] } {
  const ids = conflicts.flatMap((conflict) => conflict.recordings.map((r) => r.jobId));
  const fresh = conflicts.filter((conflict) =>
    conflict.recordings.some(
      (recording) => !reported.has(recording.jobId) && Date.parse(recording.startsAt) > now
    )
  );
  return { fresh, ids };
}

/** The job ids already reported, or none when there's no record or it can't be read. */
async function reportedConflicts(serverId: string): Promise<Set<string>> {
  const raw = await getRedis().get(REDIS_KEYS.CHANNELS_DVR_CONFLICTS(serverId));
  if (!raw) return new Set();
  try {
    const parsed: unknown = JSON.parse(raw);
    return new Set(
      Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []
    );
  } catch {
    return new Set();
  }
}

/** Whether tuner conflicts are due a check: the first check after a start, then every 5 minutes. */
export function conflictsDue(state: ServerAlertState, now: number = Date.now()): boolean {
  return now - state.conflictsCheckedAt >= CONFLICT_INTERVAL_MS;
}

async function checkConflicts(
  client: ChannelsDvrClient,
  server: { id: string; name: string },
  evaluationServer: EvaluationServer,
  state: ServerAlertState
): Promise<void> {
  if (!conflictsDue(state)) return;
  state.conflictsCheckedAt = Date.now();
  const key = REDIS_KEYS.CHANNELS_DVR_CONFLICTS(server.id);
  try {
    // Nothing listens: skip the requests, and forget what was reported, so an alert turned on
    // later hears about conflicts that are already there.
    if (!(await serverListens('dvr.tuner_conflict', server.id))) {
      await getRedis().del(key);
      return;
    }
    const conflicts = await client.getTunerConflicts();
    const { fresh, ids } = pickNewConflicts(await reportedConflicts(server.id), conflicts);
    await getRedis().set(key, JSON.stringify(ids));
    if (fresh.length === 0) return;
    const count = fresh.reduce((sum, conflict) => sum + conflict.recordings.length, 0);
    logger.info(`${server.name}: tuner conflict ahead (${count} recordings)`);
    await dispatchDvrTunerConflict(evaluationServer, fresh);
  } catch (error) {
    // Tried again in 5 minutes; recordings and disk still get checked every minute.
    logger.debug(`${server.name}: tuner conflict check failed`, { error });
  }
}

export async function runChannelsDvrAlertCheck(): Promise<void> {
  try {
    const rows = (await liveServers()).filter((row) => row.type === 'channels_dvr');
    for (const server of rows) {
      // One server being unreachable leaves the rest to run; server.down covers reachability.
      try {
        await checkServer({
          id: server.id,
          name: server.name,
          type: server.type as ServerType,
          url: server.url,
        });
      } catch (error) {
        logger.debug(`${server.name}: alert check failed`, { error });
      }
    }
    // Forget servers that were removed.
    const live = new Set(rows.map((row) => row.id));
    for (const id of states.keys()) {
      if (live.has(id)) continue;
      states.delete(id);
      await getRedis()
        .del(REDIS_KEYS.CHANNELS_DVR_LINEUP(id), REDIS_KEYS.CHANNELS_DVR_CONFLICTS(id))
        .catch(() => undefined);
    }
  } catch (error) {
    logger.error('Check failed', { error });
  }
}

export function startChannelsDvrAlertMonitor(): void {
  if (timers) return;
  timers = startPeriodic(INITIAL_DELAY_MS, CHECK_INTERVAL_MS, runChannelsDvrAlertCheck);
  logger.info('Monitor started (every 60s)');
}

export function stopChannelsDvrAlertMonitor(): void {
  timers?.stop();
  timers = null;
}
