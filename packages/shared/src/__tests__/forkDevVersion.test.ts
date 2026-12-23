import { describe, expect, it } from 'vitest';
import { parseForkDevVersion } from '../forkDevVersion.js';

describe('parseForkDevVersion', () => {
  it('reads the release a dev build follows and its build number', () => {
    expect(parseForkDevVersion('3.3.3-d4')).toEqual({
      upstreamVersion: '3.3.3',
      devBuild: 4,
      forkVersion: '3.3.3-d4',
    });
    expect(parseForkDevVersion('v3.3.3-d12')?.forkVersion).toBe('3.3.3-d12');
  });

  it('rejects release versions, timestamps and anything else', () => {
    for (const version of ['3.3.3-r1', 'v20261219080000', '3.3-d1', '3.3.3-d', '3.3.3-dev.1', '']) {
      expect(parseForkDevVersion(version)).toBeNull();
    }
    expect(parseForkDevVersion(null)).toBeNull();
    expect(parseForkDevVersion(undefined)).toBeNull();
  });
});
