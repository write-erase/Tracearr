import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { VersionInfo } from '@tracearr/shared';
import { UpdateDialog } from './UpdateDialog';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

function version(tag: string): VersionInfo {
  const latest: NonNullable<VersionInfo['fork']['latest']> = {
    version: '2.5.1',
    upstreamVersion: '2.5.1',
    forkRevision: 2,
    forkVersion: '2.5.1-r2',
    tag: 'v2.5.1-r2',
    releaseUrl: 'https://github.com/write-erase/Tracearr/releases/tag/v2.5.1-r2',
    publishedAt: '2026-09-27T00:00:00Z',
    isPrerelease: false,
    releaseName: null,
    releaseNotes: null,
    upgradeWarnings: [],
  };

  return {
    current: {
      version: '2.5.1',
      upstreamVersion: '2.5.1',
      forkRevision: 1,
      forkVersion: '2.5.1-r1',
      forkReleaseTag: 'v2.5.1-r1',
      forkRepo: 'write-erase/Tracearr',
      imageRepo: 'ghcr.io/write-erase/tracearr',
      tag,
      commit: null,
      buildDate: null,
      isPrerelease: false,
    },
    fork: { latest, updateAvailable: true },
    upstream: { latest: null, updateAvailable: false },
    recommended: { kind: 'fork-update', target: latest },
    lastChecked: null,
  };
}

describe('UpdateDialog image commands', () => {
  it.each([
    ['v2.5.1-r1', 'latest'],
    ['supervised-2.5.1-r1', 'supervised'],
  ])('shows the image this build came from for %s', (currentTag, updateTag) => {
    render(<UpdateDialog open onOpenChange={vi.fn()} version={version(currentTag)} />);

    expect(
      screen.getByText(`docker pull ghcr.io/write-erase/tracearr:${updateTag}`)
    ).toBeInTheDocument();
    expect(screen.queryByText(/distracearr/)).toBeNull();
  });
});

describe('UpdateDialog on a dev image', () => {
  function devVersion(tag: string): VersionInfo {
    const base = version(tag);
    const latest = {
      ...(base.recommended.kind === 'fork-update' ? base.recommended.target : base.fork.latest!),
      version: '3.3.3-d3',
      upstreamVersion: '3.3.3',
      forkRevision: 3,
      forkVersion: '3.3.3-d3',
      tag: '3.3.3-d3',
      releaseUrl: 'https://github.com/write-erase/Tracearr/compare/aaa...bbb',
    };
    return {
      ...base,
      current: { ...base.current, version: 'v20261219140000', forkVersion: '3.3.3-d1', tag },
      fork: { latest, updateAvailable: true },
      recommended: { kind: 'fork-update', target: latest },
    };
  }

  it.each(['dev', 'supervised-dev'])('pulls its own %s tag again', (tag) => {
    render(<UpdateDialog open onOpenChange={vi.fn()} version={devVersion(tag)} />);

    expect(screen.getByText(`docker pull ghcr.io/write-erase/tracearr:${tag}`)).toBeInTheDocument();
    expect(screen.getByText('3.3.3-d1')).toBeInTheDocument();
    expect(screen.getByText('3.3.3-d3')).toBeInTheDocument();
  });
});
