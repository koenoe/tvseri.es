import type { AppWelcomeState, SeriesViewerState } from '@tvseri.es/schemas';
import { setupStatusOf } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { toControlState } from '@/lib/marking/controlState';

import { provisionalState } from './answers';
import { fill, WELCOME_COPY } from './copy';
import { pickedCounts, welcomeStanding, welcomeTileWords } from './standing';
import { welcomeStateOf } from './state';

const watching = (label: string): AppWelcomeState => ({
  kind: 'watching',
  label,
});
const FINISHED: AppWelcomeState = { kind: 'finished', label: 'Seen it all' };
const UP_TO_DATE: AppWelcomeState = { kind: 'up-to-date', label: 'Up to date' };
const WATCHLIST: AppWelcomeState = { kind: 'watchlist', label: 'Watchlist' };

const anyState = fc.constantFrom<AppWelcomeState>(
  null,
  watching('Up to S02E03'),
  FINISHED,
  UP_TO_DATE,
  WATCHLIST,
);

describe('welcomeStanding: where a picked series stands on each grid step', () => {
  it('leaves an unpicked series unpicked on both steps', () => {
    expect(welcomeStanding('watching', null)).toBe('unpicked');
    expect(welcomeStanding('watched', null)).toBe('unpicked');
  });

  it('ticks a series being watched or on the watchlist on Watching, and holds it on Watched', () => {
    for (const state of [watching('Just started'), WATCHLIST]) {
      expect(welcomeStanding('watching', state)).toBe('ticked');
      expect(welcomeStanding('watched', state)).toBe('held');
    }
  });

  it('ticks a finished or caught-up series on Watched, and holds it on Watching', () => {
    for (const state of [FINISHED, UP_TO_DATE]) {
      expect(welcomeStanding('watched', state)).toBe('ticked');
      expect(welcomeStanding('watching', state)).toBe('held');
    }
  });

  // Owner decision 16 Dec: each series counts once, by its shelf
  it('counts "Seen it all" on a running series, Up to date, on Watched only', () => {
    expect(pickedCounts([UP_TO_DATE])).toEqual({ watched: 1, watching: 0 });
  });

  it('counts a season stop picked on Watched, which lands In progress, on Watching', () => {
    const stop = watching('Up to S2');
    expect(welcomeStanding('watching', stop)).toBe('ticked');
    expect(welcomeStanding('watched', stop)).toBe('held');
    expect(pickedCounts([stop])).toEqual({ watched: 0, watching: 1 });
  });

  // Part of it… on a one-season series: the episode picked is an episode
  // stop, In progress, so it counts on Watching only, and reads so on Watched
  it('counts an episode stop picked on Watched for a one-season series on Watching only', () => {
    fc.assert(
      fc.property(fc.integer({ max: 30, min: 1 }), (episodeNumber) => {
        const answer = {
          kind: 'upTo',
          ref: { episodeNumber, seasonNumber: 1 },
        } as const;
        const state = provisionalState(answer);
        expect(welcomeStanding('watching', state)).toBe('ticked');
        expect(welcomeStanding('watched', state)).toBe('held');
        expect(pickedCounts([state])).toEqual({ watched: 0, watching: 1 });
        expect(welcomeTileWords('watched', state, true)).toBe(
          'countsOnWatching',
        );
        const words = fill(WELCOME_COPY.watched.countsOnWatching, {
          label: state?.label ?? '',
        });
        expect(words).toMatch(
          episodeNumber === 1
            ? /^Just started · Watching$/
            : /^Up to S01E\d{2} · Watching$/,
        );
      }),
    );
  });

  it('ticks every picked series on exactly one step, so no series counts twice', () => {
    fc.assert(
      fc.property(anyState, (state) => {
        const both = [
          welcomeStanding('watching', state),
          welcomeStanding('watched', state),
        ];
        if (state === null) {
          return both.every((standing) => standing === 'unpicked');
        }
        return (
          both.filter((s) => s === 'ticked').length === 1 &&
          both.filter((s) => s === 'held').length === 1
        );
      }),
    );
  });
});

describe('welcomeTileWords: which words a picked tile shows', () => {
  it('shows its own label where it is ticked, and nothing unpicked', () => {
    expect(welcomeTileWords('watching', watching('Up to S02E05'), false)).toBe(
      'label',
    );
    expect(welcomeTileWords('watched', FINISHED, true)).toBe('label');
    expect(welcomeTileWords('watched', null, true)).toBeNull();
  });

  it('says on Watched that a season stop picked there counts on Watching: "Up to S2 · Watching"', () => {
    expect(welcomeTileWords('watched', watching('Up to S2'), true)).toBe(
      'countsOnWatching',
    );
  });

  it('holds a series picked on Watching in Watching’s words on Watched, and Watched’s on Watching', () => {
    expect(welcomeTileWords('watched', watching('Up to S02E05'), false)).toBe(
      'onWatching',
    );
    expect(welcomeTileWords('watching', UP_TO_DATE, true)).toBe('onWatched');
    expect(welcomeTileWords('watching', FINISHED, false)).toBe('onWatched');
  });
});

describe('pickedCounts: the steps’ buttons count what they show ticked', () => {
  it('counts the owner’s case as the cards show it: Up to S02E03 on Watching, the finished one on Watched', () => {
    expect(pickedCounts([watching('Up to S02E03'), FINISHED])).toEqual({
      watched: 1,
      watching: 1,
    });
  });

  it('counts each step’s ticks, and every pick once across both steps', () => {
    fc.assert(
      fc.property(fc.array(anyState, { maxLength: 40 }), (states) => {
        const counts = pickedCounts(states);
        const ticked = (step: 'watched' | 'watching') =>
          states.filter((state) => welcomeStanding(step, state) === 'ticked')
            .length;
        return (
          counts.watching === ticked('watching') &&
          counts.watched === ticked('watched') &&
          counts.watching + counts.watched ===
            states.filter((state) => state !== null).length
        );
      }),
    );
  });
});

/** A series as the API reads it, one per state it can be in */
const anyViewerState = fc.oneof(
  fc.constant<SeriesViewerState>({ onWatchlist: true, state: 'watchlist' }),
  fc
    .record({ episode: fc.integer({ max: 12, min: 1 }), season: fc.nat(5) })
    .map<SeriesViewerState>(({ episode, season }) => ({
      next: { episodeNumber: episode, seasonNumber: season + 1 },
      onWatchlist: false,
      seasonTotal: 12,
      seasonWatched: episode - 1,
      state: 'watching',
    })),
  fc.constant<SeriesViewerState>({ onWatchlist: false, state: 'up-to-date' }),
  fc.constant<SeriesViewerState>({ onWatchlist: false, state: 'finished' }),
);

/**
 * The client's counts and the server's setup parts, each down its own path:
 * the welcome words a state (`welcomeStateOf`) and counts it (`pickedCounts`);
 * the API reads which shelves hold a series (`setupStatusOf`)
 */
describe('the welcome’s counts and the server’s setup parts', () => {
  it('agree for any library: a step has a count exactly when its part is done', () => {
    fc.assert(
      fc.property(fc.array(anyViewerState, { maxLength: 20 }), (library) => {
        const counts = pickedCounts(
          library.map((state) => welcomeStateOf(toControlState(state))),
        );
        const { parts } = setupStatusOf(
          { createdAt: '2026-12-16T00:00:00.000Z', username: 'calm-otter-1' },
          {
            connected: false,
            // every state but `new` is the shelf of the same name
            shelves: library.flatMap(({ state }) =>
              state === 'new' ? [] : [state],
            ),
          },
        );
        expect(counts.watching > 0).toBe(parts.watching);
        expect(counts.watched > 0).toBe(parts.watched);
      }),
    );
  });
});
