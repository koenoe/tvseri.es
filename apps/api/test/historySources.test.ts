import { PLEX_WATCH_PROVIDER } from '@tvseri.es/constants';
import {
  HistoryPageSchema,
  PLEX_PROVIDER_NAME,
  WATCH_SOURCES,
} from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { readAnswer } from './answer';
import { db } from './db';
import { measureReads } from './readUnits';
import { request } from './request';
import { OTHER_USER_ID, seedUser, USER_ID } from './seed';
import { withStream } from './stream';

/**
 * Where each watch came from, as History reads it (HS Final, HS States):
 * every read that feeds a row says its source, stored or read from an older
 * record, and never hands a member the import id.
 */

const SHOW = 4400;
const UUID = '6f0b2c1e-9d4a-4b7e-8c3f-1a2b3c4d5e6f';
const TAG = '0b9c1f9e-2f4b-4c3a-9a51-3f6f5d0c7e21';
const pad = (value: number) => String(value).padStart(3, '0');

/** One stored episode of SHOW, season 1, watched on `day` of 2025 (UTC) */
const record = (
  episode: number,
  at: number,
  fields: Readonly<Record<string, unknown>> = {},
) => ({
  episodeNumber: episode,
  episodeTitle: `Episode ${episode}`,
  gsi1pk: `USER#${USER_ID}#SERIES#${SHOW}`,
  gsi1sk: `S001#E${pad(episode)}`,
  gsi2pk: `USER#${USER_ID}#WATCHED`,
  gsi2sk: at,
  pk: `USER#${USER_ID}`,
  posterPath: '/p.jpg',
  runtime: 30,
  seasonNumber: 1,
  seriesId: SHOW,
  sk: `SERIES#${SHOW}#S001#E${pad(episode)}`,
  slug: 'show',
  title: 'Show',
  userId: USER_ID,
  watchedAt: at,
  watchProviderLogoPath: null,
  watchProviderName: null,
  ...fields,
});

const at = (month: number, day = 1) => Date.UTC(2025, month - 1, day, 20);

/** Every case of HS Final section 1, one episode each, oldest first */
const CASES = [
  // [episode, when, stored fields, the source History shows]
  [1, at(1), { source: 'here' }, 'here'],
  [2, at(2), { source: 'plex', watchProviderName: 'Plex' }, 'plex'],
  [3, at(3), { importId: `netflix-sync:${TAG}` }, 'netflix-sync'],
  [4, at(4), { importId: `prime-sync:${TAG}` }, 'prime-sync'],
  [5, at(5), { importId: UUID }, 'csv'],
  [6, at(6), { watchProviderName: 'Plex' }, 'plex'],
  [7, at(7), { watchProviderName: 'Netflix' }, undefined],
  [8, at(8), { importId: `bbc-sync:${TAG}`, source: 'bbc-sync' }, 'bbc-sync'],
  [9, at(9), {}, undefined],
  [10, at(10), { importId: UUID, source: 'csv' }, 'csv'],
  [11, at(11), { source: 'netflix-sync' }, 'netflix-sync'],
] as const;

const seedCases = () => {
  seedUser();
  seedUser({ id: OTHER_USER_ID });
  db.seed(
    'Watched',
    CASES.map(([episode, when, fields]) => record(episode, when, fields)),
  );
};

type Row = Readonly<Record<string, unknown>>;
type Page = Readonly<{ items: ReadonlyArray<Row>; nextCursor: string | null }>;

const history = async (query: string, as = USER_ID) => {
  const response = await request(`/user/${USER_ID}/watched?${query}`, { as });
  expect(response.status).toBe(200);
  return (await readAnswer(response, HistoryPageSchema)) as Page &
    Readonly<Record<string, unknown>>;
};

const sourcesByEpisode = (items: ReadonlyArray<Row>) =>
  Object.fromEntries(
    items.map((item) => [item.episodeNumber as number, item.source]),
  );

const EXPECTED = Object.fromEntries(
  CASES.map(([episode, , , source]) => [episode, source]),
);

it('reads Plex scrobbles by the name the scrobble writes', () => {
  expect(PLEX_WATCH_PROVIDER.name).toBe(PLEX_PROVIDER_NAME);
});

describe('History says where each watch came from', () => {
  it('gives the owner every row its source', async () => {
    seedCases();

    const { items } = await history('limit=100');

    expect(sourcesByEpisode(items)).toEqual(EXPECTED);
    // The owner's own rows keep the import id (nothing reads it from here,
    // but the show page's Undo reads it from its own view)
    expect(items.find((item) => item.episodeNumber === 5)?.importId).toBe(UUID);
  });

  it('gives a member the same sources and never an import id', async () => {
    seedCases();

    const response = await request(`/user/${USER_ID}/watched?limit=100`, {
      as: OTHER_USER_ID,
    });
    const body = await response.text();

    expect(sourcesByEpisode((JSON.parse(body) as Page).items)).toEqual(
      EXPECTED,
    );
    expect(body).not.toContain('importId');
    expect(body).not.toContain(TAG);
    expect(body).not.toContain(UUID);
  });

  it('gives the show page (?view=track) its sources, the import id only to the owner', async () => {
    seedCases();
    const path = `/user/${USER_ID}/watched/series/${SHOW}?view=track`;

    const own = (await (
      await request(path, { as: USER_ID })
    ).json()) as ReadonlyArray<Row>;
    const theirs = await (await request(path, { as: OTHER_USER_ID })).text();

    expect(sourcesByEpisode(own)).toEqual(EXPECTED);
    expect(own.find((item) => item.episodeNumber === 3)?.importId).toBe(
      `netflix-sync:${TAG}`,
    );
    expect(sourcesByEpisode(JSON.parse(theirs) as ReadonlyArray<Row>)).toEqual(
      EXPECTED,
    );
    expect(theirs).not.toContain('importId');
  });

  it('never hands a member an import id from a show’s full items either', async () => {
    seedCases();

    const body = await (
      await request(`/user/${USER_ID}/watched/series/${SHOW}`, {
        as: OTHER_USER_ID,
      })
    ).text();

    expect(body).not.toContain('importId');
    expect(body).not.toContain(UUID);
  });
});

const iso = (ms: number) => new Date(ms).toISOString();
const month = (m: number) =>
  `start_date=${iso(Date.UTC(2025, m - 1, 1))}&end_date=${iso(Date.UTC(2025, m, 1) - 1)}`;

describe('Came from filters the diary (?from=)', () => {
  it.each(WATCH_SOURCES)(
    '%s: exactly the rows that show it, newest first',
    async (source) => {
      seedCases();

      const { items, nextCursor } = await history(`from=${source}&limit=100`);

      const expected = CASES.filter(([, , , shown]) => shown === source)
        .map(([episode]) => episode)
        .reverse();
      expect(items.map((item) => item.episodeNumber)).toEqual(expected);
      expect(items.every((item) => item.source === source)).toBe(true);
      expect(nextCursor).toBeNull();
    },
  );

  it('services: every streaming sync’s rows and Plex’s together, newest first (Brought in)', async () => {
    seedCases();

    const { items, nextCursor } = await history('from=services&limit=100');

    expect(items.map((item) => item.episodeNumber)).toEqual([
      11, 8, 6, 4, 3, 2,
    ]);
    expect(items.map((item) => item.source)).toEqual([
      'netflix-sync',
      'bbc-sync',
      'plex',
      'prime-sync',
      'netflix-sync',
      'plex',
    ]);
    expect(nextCursor).toBeNull();
  });

  it('fills each page from further back, and pages on without repeats', async () => {
    seedUser();
    db.seed(
      'Watched',
      Array.from({ length: 60 }, (_, index) =>
        record(index + 1, at(1, 1) + index * 60_000, {
          source: index % 3 === 0 ? 'here' : 'netflix-sync',
        }),
      ),
    );

    const seen: number[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const page: Page = await history(
        `from=here&limit=7${cursor ? `&cursor=${cursor}` : ''}`,
      );
      expect(page.items.length).toBeLessThanOrEqual(7);
      seen.push(...page.items.map((item) => item.episodeNumber as number));
      cursor = page.nextCursor;
      pages += 1;
    } while (cursor && pages < 10);

    expect(seen).toEqual(
      Array.from({ length: 20 }, (_, index) => 58 - index * 3),
    );
    expect(pages).toBe(3);
  });

  it('lets a member filter someone’s History too, still without import ids', async () => {
    seedCases();

    const response = await request(
      `/user/${USER_ID}/watched?from=csv&limit=100`,
      { as: OTHER_USER_ID },
    );
    const body = await response.text();

    expect(
      (JSON.parse(body) as Page).items.map((item) => item.episodeNumber),
    ).toEqual([10, 5]);
    expect(body).not.toContain('importId');
  });

  it('refuses a source it does not know', async () => {
    seedCases();

    const response = await request(`/user/${USER_ID}/watched?from=netflix`, {
      as: USER_ID,
    });

    expect(response.status).toBe(400);
  });
});

// HS States 5: a month the source never touched says where its next newer
// episodes are (the diary reads on to the older ones itself)
describe('a filtered month with nothing from the source', () => {
  it('names the nearest newer watch from it', async () => {
    seedCases();

    const page = await history(`from=plex&${month(3)}`);

    expect(page.items).toEqual([]);
    expect(page.newer).toBe(at(6));
    expect(page).not.toHaveProperty('older');
  });

  it('is null with nothing newer from the source', async () => {
    seedCases();

    const page = await history(`from=prime-sync&${month(7)}`);

    expect(page.items).toEqual([]);
    expect(page.newer).toBeNull();
  });

  // The diary opens on the month the page holds: no look outside it
  it('names nothing when the range holds a watch from the source', async () => {
    seedCases();

    // A jump: everything up to the end of March
    const page = await history(
      `from=plex&start_date=2000-01-01T00:00:00.000Z&end_date=${iso(Date.UTC(2025, 3, 1) - 1)}`,
    );

    expect(page.items.map((item) => item.episodeNumber)).toEqual([2]);
    expect(page).not.toHaveProperty('newer');
  });

  it('only on the first page of a filtered range', async () => {
    seedCases();

    const unfiltered = await history(month(3));
    const unranged = await history('from=plex');

    expect(unfiltered).not.toHaveProperty('newer');
    expect(unranged).not.toHaveProperty('newer');
  });

  // A rare source on a long history: each page reads a bounded slice and
  // hands back a cursor, rather than thousands of items three times over
  it('reads at most 2,000 items for a page, and one look for the newer', async () => {
    seedUser();
    db.seed(
      'Watched',
      Array.from({ length: 5000 }, (_, index) =>
        record(index + 1, at(3, 1) + index * 60_000, { source: 'here' }),
      ),
    );

    const { report, result } = await measureReads(() =>
      history(`from=plex&limit=100&${month(3)}`),
    );

    expect(result.items).toEqual([]);
    expect(result.nextCursor).not.toBeNull();
    expect(result.newer).toBeNull();
    // 2,000 items for the page (a first read of 100, then 250 a read), one
    // read for the newer look (nothing after March)
    expect(report.commands.QueryCommand).toBe(10);
  });
});

// HS Final 3: the Came from list's counts, the header's population
describe('counts per source (GET /user/:id/watched/sources)', () => {
  const counts = async (as = USER_ID) => {
    const response = await request(`/user/${USER_ID}/watched/sources`, { as });
    expect(response.status).toBe(200);
    return response.json();
  };
  const CASE_COUNTS = {
    sources: {
      'appletv-sync': 0,
      'bbc-sync': 1,
      csv: 2,
      // Every source, none included
      'disney-sync': 0,
      'hbomax-sync': 0,
      here: 1,
      'netflix-sync': 2,
      'paramount-sync': 0,
      plex: 2,
      'prime-sync': 1,
    },
    unknown: 2,
  };

  it('counts every regular episode by the source it shows, unknown apart', async () => {
    seedCases();
    // A special counts nowhere, as in the header's count
    db.seed('Watched', [
      {
        ...record(1, at(12), { source: 'here' }),
        gsi1sk: 'S000#E001',
        seasonNumber: 0,
        sk: `SERIES#${SHOW}#S000#E001`,
      },
    ]);

    expect(await counts()).toEqual(CASE_COUNTS);
  });

  it('counts an undated mark too, as the header does', async () => {
    seedUser();
    const {
      gsi2pk: _,
      gsi2sk: __,
      ...undated
    } = record(1, at(1), {
      dateUnknown: true,
      source: 'plex',
    });
    db.seed('Watched', [undated]);

    expect((await counts()).sources.plex).toBe(1);
  });

  it('shows a member the same counts', async () => {
    seedCases();

    expect(await counts(OTHER_USER_ID)).toEqual(CASE_COUNTS);
  });

  it('is for members only', async () => {
    seedCases();

    const response = await request(`/user/${USER_ID}/watched/sources`);

    expect(response.status).toBe(401);
  });

  it('keeps the counts with the watched stream: a mark, an unmark, a new source', async () => {
    seedCases();
    // The read seeds the counters; from then on the stream keeps them
    await counts();

    await withStream(async () => {
      // A Plex scrobble over a synced episode: the record changes source
      db.seed('Watched', [record(3, at(3), { source: 'plex' })]);
      // A new hand mark
      db.seed('Watched', [record(12, at(12), { source: 'here' })]);
      // An old unknown mark unmarked
      await request(`/user/${USER_ID}/watched/batch/delete`, {
        as: USER_ID,
        body: [
          {
            episodeNumber: 9,
            seasonNumber: 1,
            tvSeries: {
              id: SHOW,
              posterPath: '/p.jpg',
              slug: 'show',
              title: 'Show',
            },
            userId: USER_ID,
          },
        ],
        method: 'POST',
      });
    });

    expect(await counts()).toEqual({
      sources: {
        ...CASE_COUNTS.sources,
        here: 2,
        'netflix-sync': 1,
        plex: 3,
      },
      unknown: 1,
    });
  });
});
