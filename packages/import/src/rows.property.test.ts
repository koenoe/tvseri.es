import type { NetflixViewedItem } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { bbcRow } from './bbcRow';
import { disneyRow } from './disneyRow';
import { hboRow } from './hboRow';
import { namesEpisode, netflixRow } from './netflixRow';
import { paramountRow } from './paramountRow';
import { splitEntry } from './parseEntry';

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

  it('a Netflix series entry is the row it names; anything else is a film', () => {
    fc.assert(
      fc.property(netflixEntry, (entry) => {
        const result = netflixRow(entry, 7);
        const flagged = entry.series !== undefined && entry.series !== false;
        if (!flagged && !entry.seriesTitle) {
          expect(result).toEqual({ kind: 'film' });
          return;
        }
        // A blank show title falls back to splitting the combined title
        const named = entry.seriesTitle?.trim()
          ? {
              episode: entry.episodeTitle || entry.title,
              season: entry.seasonDescriptor ?? '',
              title: entry.seriesTitle,
            }
          : splitEntry(entry.title);
        const row = {
          episode: named.episode.trim(),
          index: 7,
          season: named.season.trim(),
          title: named.title.trim(),
          watchedAt: entry.date,
          watchProvider: 'Netflix',
        };
        expect(result).toEqual(
          row.title && row.episode
            ? { kind: 'episode', row }
            : { kind: 'film' },
        );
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

  it('an iPlayer row: its series, its position, else the number or title in the subtitle', () => {
    const subtitled = fc.record({
      durationSeconds: fc.constant(null),
      parentPosition: fc.option(fc.integer({ max: 20, min: 1 })),
      rest: fc.constantFrom('6. The Line', 'Episode 3', 'The Line', '', ' '),
      series: fc.option(fc.integer({ max: 9, min: 1 })),
      title: fc.constantFrom('Line of Duty', ' Line of Duty ', '', ' '),
    });
    fc.assert(
      fc.property(subtitled, ({ rest, series, ...episode }) => {
        const subtitle = series === null ? rest : `Series ${series}: ${rest}`;
        const row = bbcRow({ ...episode, subtitle }, 3, 99);
        const fromText = rest.trim() === 'Episode 3' ? 3 : rest.trim();
        const cell = episode.parentPosition ?? fromText;
        const title = episode.title.trim();
        expect(row).toEqual(
          title && String(cell) !== ''
            ? {
                episode: cell,
                index: 3,
                season: series === null ? '' : `Series ${series}`,
                title,
                watchedAt: 99,
                watchProvider: 'BBC iPlayer',
              }
            : null,
        );
      }),
    );
  });

  it('an HBO Max row names its show and episode, trimmed; a film is none', () => {
    const video = fc.record({
      episodeNumber: fc.option(fc.integer({ max: 30, min: 0 })),
      name: text,
      seasonNumber: fc.option(fc.integer({ max: 30, min: 0 })),
      showName: fc.option(text),
      videoType: fc.constantFrom('EPISODE', 'MOVIE', 'CLIP'),
    });
    fc.assert(
      fc.property(video, fc.option(fc.nat()), (each, watchedAt) => {
        const row = hboRow(each, 0, watchedAt);
        if (each.videoType !== 'EPISODE') {
          expect(row).toBeNull();
          return;
        }
        if (row) {
          expect(namesEpisode(row)).toBe(true);
          expect(isTrimmed(row.title)).toBe(true);
          expect(isTrimmed(row.episode)).toBe(true);
          expect(row.watchedAt).toBe(watchedAt);
        }
      }),
    );
  });

  it('a Paramount+ row names its show and episode, trimmed, numbers read only from digits', () => {
    const numbered = fc.oneof(
      fc.integer({ max: 300, min: 0 }).map(String),
      fc.constantFrom('', 'Special', ' 4 '),
    );
    const episode = fc.record({
      episodeNumber: numbered,
      seasonNumber: numbered,
      showTitle: text,
      title: text,
    });
    fc.assert(
      fc.property(episode, fc.nat(), (each, watchedAt) => {
        const row = paramountRow(each, 0, watchedAt);
        if (!row) {
          return;
        }
        expect(namesEpisode(row)).toBe(true);
        expect(isTrimmed(row.title)).toBe(true);
        expect(isTrimmed(row.episode)).toBe(true);
        expect(row.season === '' || Number.isInteger(row.season)).toBe(true);
        expect(row.watchedAt).toBe(watchedAt);
      }),
    );
  });

  it('a Disney+ row names its series and episode, trimmed; a film is none', () => {
    const played = fc.record({
      episode: fc.option(fc.integer({ max: 30, min: 0 })),
      season: fc.option(fc.integer({ max: 30, min: 0 })),
      series: fc.option(text),
      title: text,
    });
    fc.assert(
      fc.property(played, fc.option(fc.nat()), (each, watchedAt) => {
        const row = disneyRow(each, 0, watchedAt);
        if (each.series === null) {
          expect(row).toBeNull();
          return;
        }
        if (row) {
          expect(namesEpisode(row)).toBe(true);
          expect(isTrimmed(row.title)).toBe(true);
          expect(isTrimmed(row.episode)).toBe(true);
          expect(row.watchedAt).toBe(watchedAt);
        }
      }),
    );
  });
});
