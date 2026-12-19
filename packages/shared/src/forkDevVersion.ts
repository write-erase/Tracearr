/**
 * Dev image versions (fork). Images built from the `dev` branch are numbered after the upstream
 * version of the newest fork release: `3.3.3-d4` is the fourth dev image published since 3.3.3.
 * Releases keep their `-rN` form, and the two are never compared with each other, so a dev install
 * only hears about newer dev images and a release install only about newer releases.
 */

export interface ParsedForkDevVersion {
  /** Upstream version of the fork release the build follows, e.g. `3.3.3` */
  upstreamVersion: string;
  /** Dev images published since that upstream version */
  devBuild: number;
  /** Normalized, without a leading `v`, e.g. `3.3.3-d4` */
  forkVersion: string;
}

const DEV_VERSION = /^v?(\d+\.\d+\.\d+)-d(\d+)$/;

export function parseForkDevVersion(
  version: string | null | undefined
): ParsedForkDevVersion | null {
  const match = version?.trim().match(DEV_VERSION);
  if (!match) return null;
  const [, upstreamVersion, build] = match;
  const devBuild = Number(build);
  if (!upstreamVersion || !Number.isSafeInteger(devBuild)) return null;
  return { upstreamVersion, devBuild, forkVersion: `${upstreamVersion}-d${devBuild}` };
}
