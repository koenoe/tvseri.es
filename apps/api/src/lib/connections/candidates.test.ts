import { afterEach, describe, expect, it, vi } from 'vitest';

import { candidatesOf, planOf, rememberShows } from './candidates';

const DAY = 86_400_000;
const NOW = Date.parse('2026-12-01T04:00:00Z');

type Title = Readonly<{ id: string; show?: string }>;

const listed = (titles: ReadonlyArray<Title>, seen = 0) =>
  titles.map((entry) => ({ entry, seen }));
const NIGHTLY = { full: false, newSince: NOW - 3 * DAY, shows: ['a'] };

afterEach(() => {
  vi.restoreAllMocks();
});

describe('candidatesOf', () => {
  // A changed listing must cost money, never plays: and say so
  it('asks about every title, loudly, when the catalogue names no show', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const titles = listed([{ id: '1' }, { id: '2' }]);
    expect(
      candidatesOf(titles, ({ show }) => show, NIGHTLY, new Set(), 'TEST'),
    ).toHaveLength(2);
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('[TEST] the catalogue names no show'),
    );
  });

  it('asks about the plan’s shows, the rail’s and new titles only', () => {
    const titles = [
      ...listed([
        { id: 'a1', show: 'a' },
        { id: 'b1', show: 'b' },
        { id: 'c1', show: 'c' },
      ]),
      ...listed([{ id: 'new' }], NOW - DAY),
    ];
    expect(
      candidatesOf(titles, ({ show }) => show, NIGHTLY, new Set(['b']), 'TEST')
        .map(({ id }) => id)
        .sort(),
    ).toEqual(['a1', 'b1', 'new']);
  });
});

describe('the shows a sync remembers', () => {
  it('keeps each show’s latest play, and lets one unplayed for 90 days go', () => {
    expect(
      rememberShows(
        [
          { at: NOW - 100 * DAY, id: 'old' },
          { at: NOW - 5 * DAY, id: 'a' },
        ],
        [
          { at: NOW - DAY, id: 'a' },
          { at: NOW - 2 * DAY, id: 'b' },
        ],
        NOW,
      ),
    ).toEqual([
      { at: NOW - DAY, id: 'a' },
      { at: NOW - 2 * DAY, id: 'b' },
    ]);
  });

  it('plans the remembered shows played lately, and new titles from before the last sync', () => {
    expect(
      planOf(
        {
          full: false,
          shows: [
            { at: NOW - 91 * DAY, id: 'old' },
            { at: NOW - DAY, id: 'a' },
          ],
        },
        NOW - DAY,
        NOW,
      ),
    ).toEqual({ full: false, newSince: NOW - 3 * DAY, shows: ['a'] });
  });
});
