import type { NetflixViewedItem } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { bbcRow } from './bbcRow';
import { namesEpisode, netflixRow } from './netflixRow';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

/** Text as a service sends it: real names, blanks, padding */
const text = fc.oneof(
  fc.constantFrom('', ' ', '  \t', 'Dark', ' Dark ', 'Top Boy', 'Chapter One'),
  fc.string({ maxLength: 12 }),
);

const isTrimmed = (value: string | number) =>
  typeof value === 'number' || value === value.trim();

describe('import-8: no nameless episode rows', () => {
  const netflixEntry: fc.Arbitrary<NetflixViewedItem> = fc.record(
    {
      date: fc.constant(Date.UTC(2024, 0, 1)),
      episodeTitle: text,
      movieID: fc.nat(),
      seasonDescriptor: fc.oneof(text, fc.constant('Season 2')),
      series: fc.oneof(fc.nat(), fc.boolean()),
      seriesTitle: text,
      title: fc.oneof(
        text,
        fc.constantFrom(
          'Dark: Season 1: Secrets',
          ': Season 1: ',
          'Dark: Season 1:  ',
          'Glass Onion',
        ),
      ),
    },
    { requiredKeys: ['date', 'movieID', 'title'] },
  );

  it('a Netflix episode row names its show and episode, trimmed', () => {
    fc.assert(
      fc.property(netflixEntry, (entry) => {
        const result = netflixRow(entry, 0);
        if (result.kind === 'episode') {
          const { row } = result;
          expect(namesEpisode(row)).toBe(true);
          expect(isTrimmed(row.title)).toBe(true);
          expect(isTrimmed(row.season)).toBe(true);
          expect(isTrimmed(row.episode)).toBe(true);
        }
      }),
    );
  });

  it('a Netflix entry with a show but an empty episode title falls back to its title', () => {
    expect(
      netflixRow(
        {
          date: 0,
          episodeTitle: '',
          movieID: 1,
          seriesTitle: 'Dark',
          title: 'Secrets',
        },
        0,
      ),
    ).toMatchObject({ kind: 'episode', row: { episode: 'Secrets' } });
  });

  const bbcEpisode = fc.record({
    durationSeconds: fc.option(fc.nat()),
    parentPosition: fc.option(fc.integer({ max: 20, min: 1 })),
    subtitle: fc.oneof(
      text,
      fc.constantFrom(
        'Series 4: 6. The Line',
        'Series 3: Episode 3',
        'Series 2: ',
        'Series 2:   ',
        'Christmas Special',
      ),
    ),
    title: text,
  });

  it('an iPlayer row names its show and episode, trimmed', () => {
    fc.assert(
      fc.property(bbcEpisode, (episode) => {
        const row = bbcRow(episode, 0, 0);
        if (row) {
          expect(namesEpisode(row)).toBe(true);
          expect(isTrimmed(row.title)).toBe(true);
          expect(isTrimmed(row.season)).toBe(true);
          expect(isTrimmed(row.episode)).toBe(true);
        }
      }),
    );
  });
});
