import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  parseEpisodeNumber,
  recogniseSeasonNumber,
  splitEntry,
} from './parseEntry';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

/** Episode numbers written as words, as Netflix writes them */
const CARDINALS = [
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
  'Twenty',
];

describe('import-7: numbers round-trip', () => {
  it('a season number, its text and "Season n" all read as n (0 included)', () => {
    fc.assert(
      fc.property(fc.nat({ max: 10_000 }), (n) => {
        expect(recogniseSeasonNumber(n)).toBe(n);
        expect(recogniseSeasonNumber(String(n))).toBe(n);
        expect(recogniseSeasonNumber(` ${n} `)).toBe(n);
        expect(recogniseSeasonNumber(`Season ${n}`)).toBe(n);
      }),
    );
  });

  it('an episode number, "Episode n" and a labelled word all read as n', () => {
    fc.assert(
      fc.property(
        fc.integer({ max: 10_000, min: 1 }),
        fc.constantFrom('Episode', 'Chapter', 'Aflevering'),
        (n, label) => {
          expect(parseEpisodeNumber(n)).toBe(n);
          expect(parseEpisodeNumber(String(n))).toBe(n);
          expect(parseEpisodeNumber(`${label} ${n}`)).toBe(n);
          if (n <= CARDINALS.length) {
            expect(parseEpisodeNumber(`${label} ${CARDINALS[n - 1]}`)).toBe(n);
          }
        },
      ),
    );
  });

  it('an ordinal season or episode reads as its number', () => {
    const ORDINALS = [
      'First',
      'Second',
      'Third',
      'Fourth',
      'Fifth',
      'Sixth',
      'Seventh',
      'Eighth',
      'Ninth',
      'Tenth',
      'Eleventh',
      'Twelfth',
      'Thirteenth',
      'Fourteenth',
      'Fifteenth',
      'Sixteenth',
      'Seventeenth',
      'Eighteenth',
      'Nineteenth',
      'Twentieth',
    ];
    const suffix = (n: number) =>
      n % 100 >= 11 && n % 100 <= 13
        ? 'th'
        : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
    fc.assert(
      fc.property(fc.integer({ max: 999, min: 1 }), (n) => {
        expect(recogniseSeasonNumber(`${n}${suffix(n)} Season`)).toBe(n);
        expect(
          recogniseSeasonNumber(`The Complete ${n}${suffix(n)} Series`),
        ).toBe(n);
        expect(parseEpisodeNumber(`${n}${suffix(n)} Episode`)).toBe(n);
        if (n <= ORDINALS.length) {
          expect(recogniseSeasonNumber(`${ORDINALS[n - 1]} Season`)).toBe(n);
          expect(parseEpisodeNumber(`${ORDINALS[n - 1]} Episode`)).toBe(n);
        }
      }),
    );
  });

  it('no episode 0, no negative or fractional numbers', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.integer({ max: 0 }),
          fc.double({ noNaN: true }).filter((x) => !Number.isInteger(x)),
          fc.constantFrom(Number.NaN, Number.POSITIVE_INFINITY),
        ),
        (value) => {
          expect(parseEpisodeNumber(value)).toBeNull();
          if (value < 0 || !Number.isInteger(value)) {
            expect(recogniseSeasonNumber(value)).toBeNull();
          }
        },
      ),
    );
    expect(parseEpisodeNumber('0')).toBeNull();
    expect(parseEpisodeNumber('Episode 0')).toBeNull();
  });

  it('Specials is season 0, a limited series season 1', () => {
    for (const label of ['Specials', 'special', 'SPECIALS']) {
      expect(recogniseSeasonNumber(label)).toBe(0);
    }
    for (const label of ['Limited Series', 'Miniseries', 'Miniserie']) {
      expect(recogniseSeasonNumber(label)).toBe(1);
    }
  });
});

describe('import-9: a cut is never read as a number', () => {
  const ellipsis = fc.constantFrom('...', '…');
  const show = fc.constantFrom('Stranger Things', 'Fit for TV', 'Dark');

  it('"Show: Season 2..." has no season (it may be Season 21)', () => {
    fc.assert(
      fc.property(
        show,
        fc.constantFrom('Season', 'Series', 'Part', 'Volume', 'Seizoen'),
        fc.nat({ max: 99 }),
        ellipsis,
        (title, label, n, cut) => {
          const split = splitEntry(`${title}: ${label} ${n}${cut}`);
          expect(split.season).toBe('');
          expect(split.episode).toBe('');
        },
      ),
    );
  });

  it('a cut inside a season label reads no season or episode', () => {
    const labels = [
      'Season',
      'Series',
      'Part',
      'Volume',
      'Limited Series',
      'Miniseries',
      'Specials',
    ];
    const cutLabel = fc
      .constantFrom(...labels)
      .chain((label) =>
        fc
          .integer({ max: label.length - 1, min: 1 })
          .map((length) => label.slice(0, length)),
      );
    fc.assert(
      fc.property(show, cutLabel, ellipsis, (title, label, cut) => {
        const split = splitEntry(`${title}: ${label}${cut}`);
        expect(split.season).toBe('');
        expect(split.episode).toBe('');
        expect(split.title).toBe(title);
      }),
    );
  });
});
