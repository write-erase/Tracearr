import { describe, expect, it } from 'vitest';
import {
  conflictsDue,
  diskCrossings,
  lineupDue,
  looksMissed,
  pickNewConflicts,
  recordingChanges,
  type ServerAlertState,
} from '../channelsDvrAlerts.js';
import type { DvrSourceConflict } from '../../services/notifications/events.js';
import type { ChannelsDvrJobStatus } from '../../services/mediaServer/channelsDvr/jobs.js';

const fresh = (): ServerAlertState => ({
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
});

const job = (overrides: Partial<ChannelsDvrJobStatus> = {}): ChannelsDvrJobStatus => ({
  id: '1794424758-ch2',
  title: 'Beyond the Gates',
  channel: '2',
  failed: false,
  error: null,
  fileId: '1346',
  // Beyond the Gates, 13:00–14:00 CST on Nov 11, 2026.
  startsAt: 1794423600 * 1000,
  endsAt: (1794423600 + 3600) * 1000,
  skipped: false,
  ruleId: null,
  ...overrides,
});

/** What a check with nothing to report returns. */
const QUIET = { failed: [], resumed: [], glitched: [], missed: [], started: [], completed: [] };

/** A check during the airing, and one after it ended. */
const DURING = 1794424000 * 1000;
const AFTER = (1794423600 + 3600 + 60) * 1000;

describe('recordingChanges', () => {
  it('learns the current state silently on the first check', () => {
    const state = fresh();
    const changes = recordingChanges(state, {
      jobs: [job({ failed: true })],
      recordingJobIds: [],
      corruptedFileIds: ['1346'],
    });
    expect(changes).toEqual(QUIET);
    expect(state.failedJobs.has('1794424758-ch2')).toBe(true);
  });

  // The sequence from the live test: playing, Dispatcharr stream stopped (gap),
  // container stopped (failed), Dispatcharr back (Channels retried and resumed).
  it('reports a glitch, then a failure, then the resume', () => {
    const state = fresh();
    recordingChanges(state, {
      jobs: [job()],
      recordingJobIds: ['1794424758-ch2'],
      corruptedFileIds: [],
    });

    const gap = recordingChanges(state, {
      jobs: [job()],
      recordingJobIds: ['1794424758-ch2'],
      corruptedFileIds: ['1346'],
    });
    expect(gap.glitched.map((j) => j.id)).toEqual(['1794424758-ch2']);

    const failed = recordingChanges(state, {
      jobs: [job({ failed: true, error: 'connection refused' })],
      recordingJobIds: [],
      corruptedFileIds: [],
    });
    expect(failed.failed.map((j) => j.id)).toEqual(['1794424758-ch2']);
    expect(failed.glitched).toEqual([]);

    const stillFailed = recordingChanges(state, {
      jobs: [job({ failed: true })],
      recordingJobIds: [],
      corruptedFileIds: [],
    });
    expect(stillFailed).toEqual(QUIET);

    // Channels keeps Failed on after it retries; recording again is what says it resumed.
    const resumed = recordingChanges(state, {
      jobs: [job({ failed: true })],
      recordingJobIds: ['1794424758-ch2'],
      corruptedFileIds: ['1346'],
    });
    expect(resumed.resumed.map((j) => j.id)).toEqual(['1794424758-ch2']);
    // The file was already marked corrupted earlier: no second glitch for it.
    expect(resumed.glitched).toEqual([]);

    // Still recording with the old flag on: not a new failure, not a second resume.
    const stillRecording = recordingChanges(
      state,
      { jobs: [job({ failed: true })], recordingJobIds: ['1794424758-ch2'], corruptedFileIds: [] },
      DURING
    );
    expect(stillRecording).toEqual(QUIET);
  });

  it('also counts a resume when Channels clears the flag', () => {
    const state = fresh();
    recordingChanges(state, {
      jobs: [job()],
      recordingJobIds: ['1794424758-ch2'],
      corruptedFileIds: [],
    });
    recordingChanges(state, {
      jobs: [job({ failed: true })],
      recordingJobIds: [],
      corruptedFileIds: [],
    });
    const resumed = recordingChanges(state, {
      jobs: [job()],
      recordingJobIds: ['1794424758-ch2'],
      corruptedFileIds: [],
    });
    expect(resumed.resumed.map((j) => j.id)).toEqual(['1794424758-ch2']);
  });

  it('reports a second failure when a resumed recording stops before its airing ends', () => {
    const state = fresh();
    const failedJob = job({ failed: true });
    recordingChanges(state, {
      jobs: [job()],
      recordingJobIds: ['1794424758-ch2'],
      corruptedFileIds: [],
    });
    recordingChanges(
      state,
      { jobs: [failedJob], recordingJobIds: [], corruptedFileIds: [] },
      DURING
    );
    recordingChanges(
      state,
      { jobs: [failedJob], recordingJobIds: ['1794424758-ch2'], corruptedFileIds: [] },
      DURING
    );

    const again = recordingChanges(
      state,
      { jobs: [failedJob], recordingJobIds: [], corruptedFileIds: [] },
      DURING
    );
    expect(again.failed.map((j) => j.id)).toEqual(['1794424758-ch2']);

    // And it can resume again after that.
    const back = recordingChanges(
      state,
      { jobs: [failedJob], recordingJobIds: ['1794424758-ch2'], corruptedFileIds: [] },
      DURING
    );
    expect(back.resumed.map((j) => j.id)).toEqual(['1794424758-ch2']);
  });

  it('reports a resumed recording that finishes at the end of its airing as completed, not failed', () => {
    const state = fresh();
    const failedJob = job({ failed: true });
    recordingChanges(state, {
      jobs: [job()],
      recordingJobIds: ['1794424758-ch2'],
      corruptedFileIds: [],
    });
    recordingChanges(
      state,
      { jobs: [failedJob], recordingJobIds: [], corruptedFileIds: [] },
      DURING
    );
    recordingChanges(
      state,
      { jobs: [failedJob], recordingJobIds: ['1794424758-ch2'], corruptedFileIds: [] },
      DURING
    );

    const finished = recordingChanges(
      state,
      { jobs: [failedJob], recordingJobIds: [], corruptedFileIds: [] },
      AFTER
    );
    expect(finished).toEqual({ ...QUIET, completed: [failedJob] });
  });

  it("doesn't report a failed job that was already recording again when Tracearr started", () => {
    const state = fresh();
    const failedJob = job({ failed: true });
    recordingChanges(state, {
      jobs: [failedJob],
      recordingJobIds: ['1794424758-ch2'],
      corruptedFileIds: [],
    });
    const next = recordingChanges(
      state,
      { jobs: [failedJob], recordingJobIds: ['1794424758-ch2'], corruptedFileIds: [] },
      DURING
    );
    expect(next).toEqual(QUIET);
  });

  it('forgets a failed job that ended without resuming', () => {
    const state = fresh();
    recordingChanges(state, { jobs: [job()], recordingJobIds: [], corruptedFileIds: [] });
    recordingChanges(state, {
      jobs: [job({ failed: true })],
      recordingJobIds: [],
      corruptedFileIds: [],
    });
    const gone = recordingChanges(state, { jobs: [], recordingJobIds: [], corruptedFileIds: [] });
    expect(gone).toEqual(QUIET);
    expect(state.failedJobs.size).toBe(0);
  });
});

describe('diskCrossings', () => {
  it('fires low once when space drops below a threshold, even on the first check', () => {
    const state = fresh();
    expect(diskCrossings(state, 8, [10])).toEqual({ low: [10], ok: [] });
    expect(diskCrossings(state, 7, [10])).toEqual({ low: [], ok: [] });
  });

  it('waits for a one-point margin before space counts as OK again', () => {
    const state = fresh();
    diskCrossings(state, 9.5, [10]);
    expect(diskCrossings(state, 10.4, [10])).toEqual({ low: [], ok: [] });
    expect(diskCrossings(state, 9.9, [10])).toEqual({ low: [], ok: [] });
    expect(diskCrossings(state, 11.2, [10])).toEqual({ low: [], ok: [10] });
    expect(diskCrossings(state, 9.9, [10])).toEqual({ low: [10], ok: [] });
  });

  it('tracks each alert threshold on its own', () => {
    const state = fresh();
    expect(diskCrossings(state, 15, [10, 20])).toEqual({ low: [20], ok: [] });
    expect(diskCrossings(state, 9, [10, 20])).toEqual({ low: [10], ok: [] });
    expect(diskCrossings(state, 25, [10, 20])).toEqual({ low: [], ok: [10, 20] });
  });

  it('forgets thresholds no alert watches any more', () => {
    const state = fresh();
    diskCrossings(state, 5, [10]);
    diskCrossings(state, 5, []);
    expect(state.diskLevels.size).toBe(0);
  });
});

describe('lineupDue', () => {
  it('reads the lineup on the first check, then every 30 minutes', () => {
    const state = fresh();
    const now = 1794424000 * 1000;
    expect(lineupDue(state, now)).toBe(true);
    state.lineupCheckedAt = now;
    expect(lineupDue(state, now + 29 * 60_000)).toBe(false);
    expect(lineupDue(state, now + 30 * 60_000)).toBe(true);
  });
});

describe('missed recordings', () => {
  const START = 1794423600 * 1000;
  const scheduled = (overrides: Partial<ChannelsDvrJobStatus> = {}) =>
    job({ fileId: null, ...overrides });
  const check = (state: ServerAlertState, jobs: ChannelsDvrJobStatus[], now: number) =>
    recordingChanges(state, { jobs, recordingJobIds: [], corruptedFileIds: [] }, now);

  it('counts a recording as missed only after the grace period and before the airing ends', () => {
    const none = new Set<string>();
    expect(looksMissed(scheduled(), none, START + 60_000)).toBe(false);
    expect(looksMissed(scheduled(), none, START + 3 * 60_000)).toBe(true);
    expect(looksMissed(scheduled(), none, START + 3600 * 1000)).toBe(false);
  });

  it('leaves out recordings that are skipped, failed, recording or have a file', () => {
    const now = START + 5 * 60_000;
    const none = new Set<string>();
    expect(looksMissed(scheduled({ skipped: true }), none, now)).toBe(false);
    expect(looksMissed(scheduled({ failed: true }), none, now)).toBe(false);
    expect(looksMissed(scheduled({ fileId: '1346' }), none, now)).toBe(false);
    expect(looksMissed(scheduled(), new Set(['1794424758-ch2']), now)).toBe(false);
  });

  it('reports a missed recording once, on the second check that sees it', () => {
    const state = fresh();
    check(state, [], START);
    expect(check(state, [scheduled()], START + 3 * 60_000).missed).toEqual([]);
    expect(check(state, [scheduled()], START + 4 * 60_000).missed.map((j) => j.id)).toEqual([
      '1794424758-ch2',
    ]);
    expect(check(state, [scheduled()], START + 5 * 60_000).missed).toEqual([]);
  });

  it("doesn't report a recording that starts between checks", () => {
    const state = fresh();
    check(state, [], START);
    check(state, [scheduled()], START + 3 * 60_000);
    expect(check(state, [scheduled({ fileId: '1346' })], START + 4 * 60_000).missed).toEqual([]);
  });

  it("doesn't report on the first check after a start", () => {
    const state = fresh();
    check(state, [scheduled()], START + 3 * 60_000);
    expect(check(state, [scheduled()], START + 4 * 60_000).missed).toEqual([]);
  });
});

describe('recordings starting and finishing', () => {
  const ID = '1794424758-ch2';
  const check = (
    state: ServerAlertState,
    jobs: ChannelsDvrJobStatus[],
    recordingJobIds: string[],
    now: number
  ) => recordingChanges(state, { jobs, recordingJobIds, corruptedFileIds: [] }, now);

  it('reports a recording starting, and finishing at the end of its airing', () => {
    const state = fresh();
    check(state, [job({ fileId: null })], [], DURING - 120_000);
    const started = check(state, [job()], [ID], DURING);
    expect(started.started.map((j) => j.id)).toEqual([ID]);
    expect(check(state, [job()], [ID], DURING + 60_000).started).toEqual([]);

    // Finished recordings leave the job list; the last check still names it.
    const finished = check(state, [], [], AFTER);
    expect(finished.completed.map((j) => j.title)).toEqual(['Beyond the Gates']);
    expect(check(state, [], [], AFTER + 60_000).completed).toEqual([]);
  });

  it("doesn't report a recording that stops before its airing ends as completed", () => {
    const state = fresh();
    check(state, [job()], [ID], DURING);
    // Cancelled: the job is gone partway through the airing.
    expect(check(state, [], [], DURING + 60_000)).toEqual(QUIET);
  });

  it('reports a recording that fails partway as failed, not completed', () => {
    const state = fresh();
    check(state, [job()], [ID], DURING);
    const failed = check(state, [job({ failed: true })], [], DURING + 60_000);
    expect(failed.failed.map((j) => j.id)).toEqual([ID]);
    expect(failed.completed).toEqual([]);
  });

  it('reports a failed recording that comes back as resumed, not started', () => {
    const state = fresh();
    check(state, [job()], [ID], DURING);
    check(state, [job({ failed: true })], [], DURING + 60_000);
    const back = check(state, [job({ failed: true })], [ID], DURING + 120_000);
    expect(back.resumed.map((j) => j.id)).toEqual([ID]);
    expect(back.started).toEqual([]);
  });

  it("doesn't report recordings already running on the first check", () => {
    const state = fresh();
    expect(check(state, [job()], [ID], DURING)).toEqual(QUIET);
    expect(check(state, [job()], [ID], DURING + 60_000)).toEqual(QUIET);
  });
});

describe('tuner conflicts (fork)', () => {
  // Fri Dec 4, 2026, 23:00 UTC; the recordings start an hour later.
  const NOW = Date.parse('2026-12-04T23:00:00.000Z');
  const conflict = (
    jobIds: string[],
    startsAt = '2026-12-05T00:00:00.000Z'
  ): DvrSourceConflict => ({
    source: 'HDHomeRun',
    tuners: 2,
    overlapping: jobIds.length,
    recordings: jobIds.map((jobId) => ({ jobId, title: jobId, channel: '4', startsAt })),
  });

  it('reports a source the first time its recordings conflict', () => {
    const conflicts = [conflict(['a', 'b', 'c'])];
    const { fresh: found, ids } = pickNewConflicts(new Set(), conflicts, NOW);
    expect(found).toEqual(conflicts);
    expect(ids).toEqual(['a', 'b', 'c']);
  });

  it('stays quiet while the same recordings are in conflict', () => {
    const { fresh: found } = pickNewConflicts(
      new Set(['a', 'b', 'c']),
      [conflict(['a', 'b', 'c'])],
      NOW
    );
    expect(found).toEqual([]);
  });

  it('reports the source again, with every recording, when one more joins the conflict', () => {
    const conflicts = [conflict(['a', 'b', 'c', 'd'])];
    const { fresh: found } = pickNewConflicts(new Set(['a', 'b', 'c']), conflicts, NOW);
    expect(found).toEqual(conflicts);
  });

  it('forgets recordings whose conflict cleared, so a conflict that comes back is new', () => {
    const cleared = pickNewConflicts(new Set(['a', 'b', 'c']), [], NOW);
    expect(cleared.ids).toEqual([]);
    const back = pickNewConflicts(new Set(cleared.ids), [conflict(['a', 'b', 'c'])], NOW);
    expect(back.fresh).toHaveLength(1);
  });

  it("doesn't report a conflict whose new recordings have already started", () => {
    const started = conflict(['a', 'b', 'c'], '2026-12-04T22:30:00.000Z');
    const { fresh: found, ids } = pickNewConflicts(new Set(), [started], NOW);
    expect(found).toEqual([]);
    // Remembered all the same, so it isn't reported once the next one starts either.
    expect(ids).toEqual(['a', 'b', 'c']);
  });

  it('checks every 5 minutes, and on the first check after a start', () => {
    const state = fresh();
    expect(conflictsDue(state, NOW)).toBe(true);
    state.conflictsCheckedAt = NOW;
    expect(conflictsDue(state, NOW + 4 * 60_000)).toBe(false);
    expect(conflictsDue(state, NOW + 5 * 60_000)).toBe(true);
  });
});
