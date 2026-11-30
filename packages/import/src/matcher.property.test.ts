import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { compareTitles, normalizeTitle, titleKey } from './matcher';

fc.configureGlobal({ numRuns: 400, seed: 20261130 });

/** Titles as services write them: words, punctuation, '#', case, accents, other scripts */
const titleArb = fc.oneof(
  fc.string({ maxLength: 30, unit: 'grapheme' }),
  fc.string({
    maxLength: 30,
    unit: fc.constantFrom(
      ...'The Show #1: Part ...!?(U.K.)(tv) ÉéÅ日本 '.split(''),
    ),
  }),
  fc.string({ maxLength: 260, minLength: 190, unit: 'grapheme-ascii' }),
);

describe('titleKey (property)', () => {
  it('never holds a hash, nor runs past 200 characters', () => {
    fc.assert(
      fc.property(titleArb, (title) => {
        const key = titleKey(title);
        expect(key).not.toContain('#');
        expect(key.length).toBeLessThanOrEqual(200);
      }),
    );
  });

  it('gives one key to titles the matcher reads as exactly the same', () => {
    fc.assert(
      fc.property(
        titleArb,
        titleArb,
        fc.constantFrom('upper', 'pad', 'abbreviated', 'other'),
        (base, other, how) => {
          // Netflix's "(U.K.)" and "(TV)" read as TMDB's "(UK)" and nothing
          const a = how === 'abbreviated' ? `${base} (U.K.) (TV)` : base;
          const b =
            how === 'upper'
              ? a.toUpperCase()
              : how === 'pad'
                ? `  ${a} `
                : how === 'abbreviated'
                  ? `${base}  (UK)`
                  : other;
          if (compareTitles(normalizeTitle(a), normalizeTitle(b)) === 'exact') {
            expect(titleKey(a)).toBe(titleKey(b));
          }
        },
      ),
    );
  });
});
