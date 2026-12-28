import type { BackupMetadata } from './types.js';

/**
 * The version to show for a backup (fork): the fork's own, such as 3.5.0-r1. Older backups name it
 * in the image tag, and one from a dev image or from Connor's Tracearr has only the plain version.
 */
export function backupDisplayVersion(app: BackupMetadata['app']): string {
  return app.forkVersion || /\d+\.\d+\.\d+-r\d+$/.exec(app.tag ?? '')?.[0] || app.version;
}
