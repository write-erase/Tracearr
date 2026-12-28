import { describe, expect, it } from 'vitest';
import { backupDisplayVersion } from '../backupVersion.js';

describe('backupDisplayVersion', () => {
  const app = { version: '3.4.0', commit: 'abc', tag: '' };

  it('shows the fork version a backup records', () => {
    expect(backupDisplayVersion({ ...app, tag: 'dev', forkVersion: '3.5.0-d1' })).toBe('3.5.0-d1');
  });

  it.each([
    ['v3.4.0-r1', '3.4.0-r1'],
    ['supervised-3.4.0-r1', '3.4.0-r1'],
    ['dev', '3.4.0'],
    ['v3.4.0', '3.4.0'],
    ['', '3.4.0'],
  ])('reads an older backup from the tag %s as %s', (tag, shown) => {
    expect(backupDisplayVersion({ ...app, tag })).toBe(shown);
  });
});
