import { describe, expect, it } from 'vitest';
import {
  canHaveDispatcharrRelayUsers,
  joinDispatcharrUsers,
  splitDispatcharrUsers,
} from '../dispatcharrRelayUsers.js';
import { updateServerSchema } from '../schemas.js';

describe('Dispatcharr relay users (fork)', () => {
  it('splits a stored value into names, dropping blanks and repeats', () => {
    expect(splitDispatcharrUsers(' emby-live, emby-vod ,,Emby-Live')).toEqual([
      'emby-live',
      'emby-vod',
    ]);
    expect(splitDispatcharrUsers('moms-house')).toEqual(['moms-house']);
    expect(splitDispatcharrUsers(null)).toEqual([]);
  });

  it('joins names into one value, or null for none', () => {
    expect(joinDispatcharrUsers(['emby-live', ' emby-vod '])).toBe('emby-live,emby-vod');
    expect(joinDispatcharrUsers([' ', ''])).toBeNull();
  });

  it('lets every server type but Dispatcharr name users', () => {
    expect(
      ['channels_dvr', 'emby', 'jellyfin', 'plex', 'tofa', 'silo'].every(
        canHaveDispatcharrRelayUsers
      )
    ).toBe(true);
    expect(canHaveDispatcharrRelayUsers('dispatcharr')).toBe(false);
  });

  it('stores what the dialog sends as a tidy list', () => {
    const parse = (dispatcharrUser: string | null) =>
      updateServerSchema.parse({ dispatcharrUser }).dispatcharrUser;
    expect(parse('emby-live , emby-vod')).toBe('emby-live,emby-vod');
    expect(parse('  ')).toBeNull();
    expect(parse(null)).toBeNull();
    expect(() => parse('x'.repeat(151))).toThrow();
  });
});
