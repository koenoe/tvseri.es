import type { AlmostDoneItem, CatchingUpItem } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  almostDoneOf,
  catchingUpOf,
  pressed,
  seasonJustOut,
  upNextOf,
} from '@/lib/marking/testing/apiTruth';
import { scenarioArb, viewOf } from '@/lib/marking/testing/seriesScenario';
import { upNextProofOf } from '@/lib/marking/upNext';

import { liveAlmostDone } from './almost-done/live';
import { liveCatchingUp } from './catching-up/live';

/*
 * marking-51 for the overview's lanes (`prediction.property.test.ts` holds
 * the controls and Up next, and what the web can't know by design): after
 * any press, Catching up's and Almost done's rows the tab draws are the
 * ones the next load builds (`buildCatchingUp`, `buildAlmostDone`). Only
 * rows the server sent move, read with the show's Up next item.
 */

/** A Catching up row as both sides know it: minutes only where the tab says some */
const knownRun = (item: CatchingUpItem, drawn: CatchingUpItem) => ({
  episodeRuntimes: item.episodeRuntimes.map((minutes, index) =>
    drawn.episodeRuntimes[index] ? minutes : 0,
  ),
  episodes: item.episodes,
  lastWaiting: item.lastWaiting,
  nextUp: item.nextUp,
  runtimeMinutes: drawn.runtimeMinutes === null ? null : item.runtimeMinutes,
  runway: item.runway,
  waiting: item.waiting,
});

/** An Almost done row as both sides know it: the time only for the season Up next sent */
const knownRow = (item: AlmostDoneItem, sameSeason: boolean) => ({
  code: item.code,
  firstEpisodeNumber: item.firstEpisodeNumber,
  season: item.season,
  seasonTotal: item.seasonTotal,
  toGo: item.toGo,
  unwatchedEpisodes: item.unwatchedEpisodes,
  ...(sameSeason ? { timeLeftMinutes: item.timeLeftMinutes } : {}),
});

describe('the lanes’ prediction is the API’s rule (marking-51)', () => {
  it('Catching up: after any press, the row the tab draws is the one the next load builds', () => {
    fc.assert(
      fc.property(scenarioArb, (scenario) => {
        const before = viewOf(scenario);
        const item = catchingUpOf(before, scenario);
        const upNext = upNextOf(before, scenario);
        // the server listed the show: the tab only moves rows it was sent
        fc.pre(item !== null && upNext !== null);
        const { after, setAside } = pressed(scenario, before);
        fc.pre(!seasonJustOut(after, scenario));
        const truth = catchingUpOf(after, scenario);
        const drawn = setAside
          ? null
          : liveCatchingUp(item, after, upNextProofOf(upNext));

        expect(drawn === null).toBe(truth === null);
        if (drawn && truth) {
          expect(knownRun(drawn, drawn)).toEqual(knownRun(truth, drawn));
        }
      }),
      { numRuns: 500, seed: 20261205 },
    );
  });

  it('Almost done: after any press, the row the tab draws is the one the next load builds', () => {
    fc.assert(
      fc.property(scenarioArb, (scenario) => {
        const before = viewOf(scenario);
        const item = almostDoneOf(before, scenario);
        const upNext = upNextOf(before, scenario);
        fc.pre(item !== null && upNext !== null);
        const { after, setAside } = pressed(scenario, before);
        const truth = almostDoneOf(after, scenario);
        const drawn = setAside
          ? null
          : liveAlmostDone(item, after, upNextProofOf(upNext));

        expect(drawn === null).toBe(truth === null);
        if (drawn && truth) {
          const sameSeason = drawn.season === item.season;
          expect(knownRow(drawn, sameSeason)).toEqual(
            knownRow(truth, sameSeason),
          );
        }
      }),
      { numRuns: 500, seed: 20261205 },
    );
  });
});
