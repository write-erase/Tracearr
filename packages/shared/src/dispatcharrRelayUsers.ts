import { SERVER_TYPES, type ServerType } from './serverTypes.js';

/**
 * The Dispatcharr users a server signs in as to fetch channels or VOD for its own viewers
 * (fork). They're stored on the server as one comma-separated text value; Dispatcharr sign-in
 * names can't hold a comma (letters, digits and @ . + - _ only), so the list round-trips.
 */

/** The server types that can name their Dispatcharr users: every one but Dispatcharr itself. */
export const DISPATCHARR_RELAY_SERVER_TYPES: readonly ServerType[] = SERVER_TYPES.filter(
  (type) => type !== 'dispatcharr'
);

export function canHaveDispatcharrRelayUsers(type: string): boolean {
  return (DISPATCHARR_RELAY_SERVER_TYPES as readonly string[]).includes(type);
}

/** The names in a stored value, trimmed, with blanks and repeats (in any letter case) dropped. */
export function splitDispatcharrUsers(value: string | null | undefined): string[] {
  const names: string[] = [];
  for (const part of (value ?? '').split(/[,\n]/)) {
    const name = part.trim();
    if (name && !names.some((seen) => seen.toLowerCase() === name.toLowerCase())) names.push(name);
  }
  return names;
}

/** The value to store for these names; null when there are none. */
export function joinDispatcharrUsers(names: readonly string[]): string | null {
  return splitDispatcharrUsers(names.join(',')).join(',') || null;
}
