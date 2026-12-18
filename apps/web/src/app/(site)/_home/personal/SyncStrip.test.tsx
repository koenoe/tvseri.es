// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import type { ConnectionStatus } from '@tvseri.es/schemas';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { passVars } from '@/lib/connections/passVars';
import { appService } from '@/lib/connections/services/app';
import { passColours } from '@/lib/connections/services/lit';
import { planSyncStrip, syncStripParts } from '@/lib/home/syncStrip';

import SyncStrip from './SyncStrip';

const watchSync = vi.hoisted(() => vi.fn(() => () => {}));

vi.mock('@/components/connections/syncPoll', () => ({ watchSync }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ prefetch: () => {}, refresh: () => {} }),
}));

afterEach(() => {
  cleanup();
  watchSync.mockClear();
});

const NOW = Date.UTC(2026, 11, 17, 15);

const run: NonNullable<ConnectionStatus['sync']> = {
  error: null,
  films: 0,
  finishedAt: null,
  notThisShow: 0,
  requestedAt: NOW - 60_000,
  series: 2,
  since: Date.UTC(2026, 8, 1),
  skipped: 0,
  stalled: false,
  state: 'running',
  unresolved: 0,
  unresolvedOverflow: 0,
  written: 9,
};

const VARS = passVars(passColours(appService('netflix').colours));

const poster = (seriesId: number) => ({
  poster: `https://image.tmdb.org/t/p/w92/${seriesId}.jpg`,
  seriesId,
});

/** The strip as Home draws it, from the server's own plan and words */
function strip(
  sync: NonNullable<ConnectionStatus['sync']>,
  posters: ReadonlyArray<ReturnType<typeof poster>>,
) {
  const plan = planSyncStrip({
    connections: [
      {
        lastSyncedAt: null,
        profileName: 'Robin',
        service: 'netflix',
        status: 'ok',
        sync: { ...sync, nightly: false },
        unresolvedCount: 0,
      },
    ],
    now: NOW,
  });
  if (!plan) {
    throw new Error('no strip for this run');
  }
  const { line, title } = syncStripParts(plan);
  return (
    <SyncStrip
      count={plan.count}
      href="/settings/connected-apps?app=netflix"
      kind={plan.kind}
      line={line}
      posters={posters}
      service="netflix"
      sync={plan.kind === 'running' ? sync : null}
      title={title}
      vars={VARS}
    />
  );
}

describe('Home’s first-sync strip', () => {
  it('opens the pass in Connected apps, named by the server’s words, and joins the poll while it runs', () => {
    render(strip(run, [poster(1), poster(2)]));
    const link = screen.getByRole('link', {
      name: 'Netflix is bringing in your history 9 episodes so far',
    });
    expect(link.getAttribute('href')).toBe(
      '/settings/connected-apps?app=netflix',
    );
    // the pass's ground comes from the server's colours
    expect(link.style.getPropertyValue('--pass-lit')).toBe('46%');
    // the count rolls in drawn digits, out of the accessibility tree
    const drawn = [...link.querySelectorAll('[aria-hidden="true"]')].map(
      (element) => element.textContent,
    );
    expect(drawn).toContain('9');
    expect(watchSync).toHaveBeenCalledWith(
      'netflix',
      expect.objectContaining({ requestedAt: run.requestedAt }),
    );
  });

  it('says the first sync is done with a tick, and polls no more', () => {
    const done = {
      ...run,
      finishedAt: NOW - 1000,
      series: 3,
      state: 'ok',
      written: 12,
    } as const;
    render(strip(done, [poster(1), poster(2), poster(3)]));
    expect(
      screen.getByRole('link', {
        name: 'Netflix first sync done 12 episodes from 3 series',
      }),
    ).toBeTruthy();
    expect(watchSync).not.toHaveBeenCalled();
  });

  it('lands only the series found after it drew', () => {
    const { container, rerender } = render(strip(run, [poster(1)]));
    rerender(strip({ ...run, written: 14 }, [poster(2), poster(1)]));
    const images = [...container.querySelectorAll('img')];
    const landed = images.map((image) => /land/.test(image.className));
    // newest first: the new series lands, the one already there stays put
    expect(landed).toEqual([true, false]);
  });
});
