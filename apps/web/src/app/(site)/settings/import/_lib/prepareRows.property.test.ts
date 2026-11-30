import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  IMPORT_MAX_SERVICE_LENGTH,
  IMPORT_MAX_TEXT_LENGTH,
} from '@/lib/import/contract';
import { readRequestRows } from '@/lib/import/schema';
import { type ColumnMapping, NETFLIX_MAPPING } from './columns';
import { filmTitles } from './films';
import { parseDate } from './parseDate';
import { prepareRows } from './prepareRows';

fc.configureGlobal({ numRuns: 150, seed: 20261130 });

// The route checks dates against the real clock
const NOW = Date.now();

const MAPPING: ColumnMapping = {
  date: 'date',
  episode: 'episode',
  season: 'season',
  service: { column: 'service', kind: 'column' },
  show: 'show',
};

const TOO_LONG = 'x'.repeat(IMPORT_MAX_TEXT_LENGTH + 1);
/** The longest cell the route takes: imported, not flagged */
const AT_LIMIT = 'y'.repeat(IMPORT_MAX_TEXT_LENGTH);

/** Few values, so repeats, films and namesakes come up often */
const csvRow = fc.record(
  {
    date: fc.constantFrom(
      '',
      '2024-05-01',
      '2024-05-03',
      '5/1/24',
      '13/1/24',
      '1.5.2024',
      '2099-01-01',
      '1999-12-31',
      'soon',
    ),
    episode: fc.constantFrom(
      '1',
      ' 1 ',
      'Episode 1',
      '2',
      '',
      ' ',
      'Official Trailer',
      TOO_LONG,
      AT_LIMIT,
    ),
    season: fc.constantFrom(
      '1',
      'Season 1',
      '',
      'Dark',
      'dark',
      TOO_LONG,
      AT_LIMIT,
    ),
    service: fc.constantFrom(
      '',
      'Netflix',
      'n'.repeat(IMPORT_MAX_SERVICE_LENGTH),
      'n'.repeat(IMPORT_MAX_SERVICE_LENGTH + 1),
    ),
    show: fc.constantFrom(
      'Dark',
      'dark ',
      'DARK',
      'Top Boy',
      '',
      ' ',
      TOO_LONG,
      AT_LIMIT,
    ),
    Type: fc.constantFrom('TV', 'Movie'),
  },
  { requiredKeys: ['show', 'season', 'episode', 'date'] },
);

const netflixRow = fc.record({
  Date: fc.constantFrom('', '11/6/24', '6/11/24', '13/6/24', 'x', '1/1/99'),
  Title: fc.constantFrom(
    'Dark: Season 1: Secrets',
    'Dark: Season 1: Secrets',
    'dark: season 1: secrets',
    'Dark: Season 2: Lies',
    'Glass Onion',
    'Black Mirror: Specials: White Christmas',
    'Taken: Official Trailer',
    `Dark: Season 1: ${TOO_LONG}`,
  ),
});

const file = fc.oneof(
  fc
    .array(csvRow, { maxLength: 30 })
    .map((rows) => ({ mapping: MAPPING, rows })),
  fc
    .array(netflixRow, { maxLength: 30 })
    .map((rows) => ({ mapping: NETFLIX_MAPPING, rows })),
);

const keyOf = (title: unknown, season: unknown, episode: unknown) =>
  [title, season, episode]
    .map((value) =>
      String(value ?? '')
        .trim()
        .toLowerCase(),
    )
    .join('|');

type CsvRow = Readonly<Record<string, string>>;

/** The four reasons a row is not an episode, read straight off the cells */
const isFilm = (row: CsvRow) => {
  const episode = (row.episode ?? '').trim().toLowerCase();
  return (
    (row.show ?? '').trim() === '' ||
    episode === '' ||
    row.Type === 'Movie' ||
    episode.includes('trailer')
  );
};

describe('import-22: prepareRows conserves rows', () => {
  it('every row is a film, too long, a repeat, a row or a date problem', () => {
    fc.assert(
      fc.property(file, ({ mapping, rows }) => {
        const prepared = prepareRows(rows, mapping, { now: NOW });
        expect(rows.length).toBe(
          prepared.skipped.films +
            prepared.tooLong.length +
            prepared.skipped.repeats +
            prepared.rows.length +
            prepared.dateProblems.length,
        );
        expect(prepared.importable).toBe(prepared.rows.length);
        expect(prepared.datedRows + prepared.undatedRows).toBe(
          prepared.rows.length,
        );
        prepared.rows.forEach((row, i) => {
          expect(row.index).toBe(i);
        });
      }),
    );
  });
});

describe('import-23: one row per episode, with the latest date', () => {
  /** A few episodes, watched again and again */
  const repeat = fc.record({
    date: csvRow.map((row) => row.date),
    episode: fc.constantFrom('1', '2', ' 2'),
    season: fc.constantFrom('1', 'Season 1'),
    show: fc.constantFrom('Dark', 'dark '),
  });

  it('keeps the latest valid date of each repeat, undated only when none is dated', () => {
    fc.assert(
      fc.property(
        fc.array(fc.oneof(repeat, csvRow), { maxLength: 30 }),
        (rows) => {
          const prepared = prepareRows(rows, MAPPING, { now: NOW });
          const keys = prepared.rows.map((row) =>
            keyOf(row.title, row.season, row.episode),
          );
          expect(new Set(keys).size).toBe(keys.length);

          prepared.rows.forEach((row, i) => {
            // Films are skipped before repeats are merged: their dates never count
            const dates = rows
              .filter(
                (raw) =>
                  !isFilm(raw) &&
                  keyOf(raw.show, raw.season, raw.episode) === keys[i],
              )
              .map((raw) => parseDate(raw.date, prepared.dateOrder, NOW))
              .filter((date) => !('error' in date));
            const dated = dates.flatMap((date) =>
              'watchedAt' in date && date.watchedAt !== null
                ? [date.watchedAt]
                : [],
            );
            expect(row.watchedAt).toBe(
              dated.length > 0 ? Math.max(...dated) : null,
            );
          });
        },
      ),
    );
  });
});

describe('import-24: a row is a film for four reasons only', () => {
  it('films are rows without a show or an episode, of Type Movie, or trailers', () => {
    fc.assert(
      fc.property(fc.array(csvRow, { maxLength: 30 }), (rows) => {
        const prepared = prepareRows(rows, MAPPING, { now: NOW });
        const films = rows.filter(isFilm);
        expect(prepared.skipped.films).toBe(films.length);
        const named = new Set(films.map((row) => (row.show ?? '').trim()));
        for (const title of filmTitles(rows, MAPPING, 10)) {
          expect(named).toContain(title);
        }
      }),
    );
  });

  it('a season named like its show is an episode, not a film', () => {
    const prepared = prepareRows(
      [{ date: '', episode: 'Secrets', season: 'Dark', show: 'Dark' }],
      MAPPING,
      { now: NOW },
    );
    expect(prepared.skipped.films).toBe(0);
    expect(prepared.rows).toHaveLength(1);
  });
});

describe('import-25: every prepared row passes the route’s row schema', () => {
  it('flags exactly the episode rows with a cell over the limit, and keeps a service up to its limit', () => {
    fc.assert(
      fc.property(fc.array(csvRow, { maxLength: 30 }), (rows) => {
        const prepared = prepareRows(rows, MAPPING, { now: NOW });
        const over = rows.filter(
          (row) =>
            !isFilm(row) &&
            [row.show, row.season, row.episode].some(
              (cell) => (cell ?? '').length > IMPORT_MAX_TEXT_LENGTH,
            ),
        );
        expect(prepared.tooLong).toHaveLength(over.length);
      }),
      { numRuns: 300 },
    );
    // A row's service is kept up to the limit, dropped past it
    fc.assert(
      fc.property(csvRow, (row) => {
        const [prepared] = prepareRows([row], MAPPING, { now: NOW }).rows;
        const service = row.service ?? '';
        if (prepared) {
          expect(prepared.watchProvider).toBe(
            service && service.length <= IMPORT_MAX_SERVICE_LENGTH
              ? service
              : undefined,
          );
        }
      }),
      { numRuns: 300 },
    );
  });

  it('no row is refused; over-long rows are flagged, not cut', () => {
    fc.assert(
      fc.property(file, ({ mapping, rows }) => {
        const prepared = prepareRows(rows, mapping, { now: NOW });
        const { refused, rows: accepted } = readRequestRows(prepared.rows);
        expect(refused).toEqual([]);
        expect(accepted).toHaveLength(prepared.rows.length);
        for (const row of prepared.rows) {
          expect(row.title).not.toContain(TOO_LONG.slice(0, 200));
          expect(String(row.season)).not.toContain(TOO_LONG.slice(0, 200));
          expect(String(row.episode)).not.toContain(TOO_LONG.slice(0, 200));
        }
      }),
    );
  });
});
