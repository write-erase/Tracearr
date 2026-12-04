import { describe, expect, it } from 'vitest';
import { newlyFullAccounts, type AccountAlertState } from '../dispatcharrAlerts.js';

const MINUTE = 60_000;
const NOW = Date.parse('2026-12-04T23:00:00.000Z');

const account = (inUse: number | null, maxStreams: number | null = 2) => ({
  id: 1,
  name: 'Primary',
  inUse,
  maxStreams,
});

describe('newlyFullAccounts (fork)', () => {
  it('reports an account the check it fills up', () => {
    const state = new Map<number, AccountAlertState>();
    expect(newlyFullAccounts(state, [account(1)], NOW)).toEqual([]);
    expect(newlyFullAccounts(state, [account(2)], NOW + MINUTE)).toEqual([
      { id: 1, name: 'Primary', inUse: 2, limit: 2 },
    ]);
  });

  it('reports an account already full on the first check', () => {
    const state = new Map<number, AccountAlertState>();
    expect(newlyFullAccounts(state, [account(2)], NOW)).toHaveLength(1);
  });

  it('stays quiet while the account stays full', () => {
    const state = new Map<number, AccountAlertState>();
    newlyFullAccounts(state, [account(2)], NOW);
    expect(newlyFullAccounts(state, [account(2)], NOW + MINUTE)).toEqual([]);
    expect(newlyFullAccounts(state, [account(3)], NOW + 2 * MINUTE)).toEqual([]);
  });

  it('reports it again only after a free connection and 30 minutes', () => {
    const state = new Map<number, AccountAlertState>();
    newlyFullAccounts(state, [account(2)], NOW);
    // A stream stops and another takes its place a minute later: not news.
    newlyFullAccounts(state, [account(1)], NOW + MINUTE);
    expect(newlyFullAccounts(state, [account(2)], NOW + 2 * MINUTE)).toEqual([]);
    // Still full past the 30 minutes: the account never freed up, so nothing new.
    expect(newlyFullAccounts(state, [account(2)], NOW + 31 * MINUTE)).toEqual([]);
    // Frees up, then fills again past the 30 minutes.
    newlyFullAccounts(state, [account(1)], NOW + 32 * MINUTE);
    expect(newlyFullAccounts(state, [account(2)], NOW + 33 * MINUTE)).toHaveLength(1);
  });

  it('leaves out accounts with no limit, and counts it cannot read', () => {
    const state = new Map<number, AccountAlertState>();
    expect(newlyFullAccounts(state, [account(5, null)], NOW)).toEqual([]);
    expect(newlyFullAccounts(state, [account(null)], NOW)).toEqual([]);
  });

  it('forgets accounts that are gone', () => {
    const state = new Map<number, AccountAlertState>();
    newlyFullAccounts(state, [account(2)], NOW);
    newlyFullAccounts(state, [], NOW + MINUTE);
    expect(state.size).toBe(0);
  });
});
