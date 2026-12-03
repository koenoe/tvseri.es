import fc from 'fast-check';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import {
  compareEpisodes,
  episodeCode,
  MAX_SEASON_NUMBER,
  parseEpisodeCode,
} from './episode-code';
import { EpisodeCodeSchema } from './series-prefs';

fc.configureGlobal({ numRuns: 500, seed: 20261130 });

const ref = fc.record({
  episodeNumber: fc.integer({ max: 9999, min: 0 }),
  seasonNumber: fc.integer({ max: MAX_SEASON_NUMBER, min: 0 }),
});

/** Any spelling `EpisodeCodeSchema` takes: either case, any zero-padding */
const spelling = fc
  .record({
    e: fc.integer({ max: 9999, min: 0 }),
    eCase: fc.constantFrom('E', 'e'),
    ePad: fc.integer({ max: 4, min: 1 }),
    s: fc.integer({ max: MAX_SEASON_NUMBER, min: 0 }),
    sCase: fc.constantFrom('S', 's'),
    sPad: fc.integer({ max: 4, min: 1 }),
  })
  .map(
    ({ e, eCase, ePad, s, sCase, sPad }) =>
      `${sCase}${String(s).padStart(sPad, '0')}${eCase}${String(e).padStart(ePad, '0')}`,
  );

describe('episode codes (marking-1)', () => {
  it('round-trip: parse(code(ref)) is ref', () => {
    fc.assert(
      fc.property(ref, (each) => {
        expect(parseEpisodeCode(episodeCode(each))).toEqual(each);
      }),
    );
  });

  it('one episode has one code: S, two digits at least, E, two digits at least', () => {
    fc.assert(
      fc.property(ref, (each) => {
        const code = episodeCode(each);
        expect(code).toMatch(/^S\d{2,4}E\d{2,4}$/);
        expect(code.startsWith('S00')).toBe(each.seasonNumber === 0);
      }),
    );
  });

  it('the schema normalises any spelling to the canonical code, and that is a fixed point', () => {
    fc.assert(
      fc.property(spelling, (text) => {
        const once = v.parse(EpisodeCodeSchema, text);
        expect(once).toBe(episodeCode(parseEpisodeCode(text)!));
        expect(v.parse(EpisodeCodeSchema, once)).toBe(once);
      }),
    );
  });

  it('two spellings of one episode are one code, so Set membership agrees', () => {
    fc.assert(
      fc.property(spelling, spelling, (a, b) => {
        const same =
          compareEpisodes(parseEpisodeCode(a)!, parseEpisodeCode(b)!) === 0;
        expect(
          v.parse(EpisodeCodeSchema, a) === v.parse(EpisodeCodeSchema, b),
        ).toBe(same);
      }),
    );
  });
});
