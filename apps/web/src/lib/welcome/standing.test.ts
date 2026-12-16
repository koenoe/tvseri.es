import type { AppWelcomeState } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { pickedCounts, welcomeStanding } from './standing';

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
const anyEntry = fc.record({ markedOnWatched: fc.boolean(), state: anyState });

describe('welcomeStanding: where a picked series stands on each grid step', () => {
  it('leaves an unpicked series unpicked on both steps', () => {
    expect(welcomeStanding('watching', null, false)).toBe('unpicked');
    expect(welcomeStanding('watched', null, true)).toBe('unpicked');
  });

  it('ticks a series being watched, caught up or on the watchlist on Watching, and holds it on Watched', () => {
    for (const state of [watching('Just started'), UP_TO_DATE, WATCHLIST]) {
      expect(welcomeStanding('watching', state, false)).toBe('ticked');
      expect(welcomeStanding('watched', state, false)).toBe('held');
    }
  });

  it('ticks a finished series on Watched only: on Watching it is held, never ticked', () => {
    expect(welcomeStanding('watching', FINISHED, false)).toBe('held');
    expect(welcomeStanding('watched', FINISHED, false)).toBe('ticked');
  });

  it('ticks anything marked on Watched there only, a season stop included', () => {
    for (const state of [watching('Up to S2'), UP_TO_DATE, FINISHED]) {
      expect(welcomeStanding('watched', state, true)).toBe('ticked');
      expect(welcomeStanding('watching', state, true)).toBe('held');
    }
  });

  it('ticks every picked series on exactly one step, so no series counts twice', () => {
    fc.assert(
      fc.property(anyEntry, ({ markedOnWatched, state }) => {
        const onWatching = welcomeStanding('watching', state, markedOnWatched);
        const onWatched = welcomeStanding('watched', state, markedOnWatched);
        if (state === null) {
          return onWatching === 'unpicked' && onWatched === 'unpicked';
        }
        return (
          [onWatching, onWatched].filter((s) => s === 'ticked').length === 1 &&
          [onWatching, onWatched].filter((s) => s === 'held').length === 1
        );
      }),
    );
  });
});

describe('pickedCounts: the steps’ buttons count what they show ticked', () => {
  it('counts the owner’s case as the cards show it: Up to S02E03 on Watching, the finished one on Watched', () => {
    expect(
      pickedCounts([
        { markedOnWatched: false, state: watching('Up to S02E03') },
        { markedOnWatched: false, state: FINISHED },
      ]),
    ).toEqual({ watched: 1, watching: 1 });
  });

  it('counts each step’s ticks, and every pick once across both steps', () => {
    fc.assert(
      fc.property(fc.array(anyEntry, { maxLength: 40 }), (entries) => {
        const counts = pickedCounts(entries);
        const ticked = (step: 'watched' | 'watching') =>
          entries.filter(
            (e) =>
              welcomeStanding(step, e.state, e.markedOnWatched) === 'ticked',
          ).length;
        const picked = entries.filter((e) => e.state !== null).length;
        return (
          counts.watching === ticked('watching') &&
          counts.watched === ticked('watched') &&
          counts.watching + counts.watched === picked
        );
      }),
    );
  });
});
