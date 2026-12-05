import { describe, expect, it } from 'vitest';

import {
  backfillPosterPath,
  posterPathFromImage,
} from '@/lib/db/backfillPosterPath';
import { db } from './db';
import { USER_ID } from './seed';

const URL_OF = (size: string, path: string) =>
  `https://image.tmdb.org/t/p/${size}${path}`;

describe('posterPathFromImage', () => {
  it.each([
    ['today’s poster size', URL_OF('w300_and_h450_bestv2', '/a1B-c_2.jpg')],
    ['the first default, original', URL_OF('original', '/a1B-c_2.jpg')],
    ['any other size', URL_OF('w500', '/a1B-c_2.jpg')],
    ['http', 'http://image.tmdb.org/t/p/w342/a1B-c_2.jpg'],
    ['a query', `${URL_OF('w342', '/a1B-c_2.jpg')}?v=1`],
    ['a bare path', '/a1B-c_2.jpg'],
  ])('reads the path from %s', (_form, image) => {
    expect(posterPathFromImage(image)).toBe('/a1B-c_2.jpg');
  });

  it.each([
    ['empty', ''],
    ['no path', 'https://image.tmdb.org/t/p/w500'],
    ['another host', 'https://example.com/t/p/w500/a.jpg'],
    ['a nested path', URL_OF('w500', '/x/a.jpg')],
    ['no image extension', URL_OF('w500', '/a.txt')],
  ])('gives null for %s', (_form, image) => {
    expect(posterPathFromImage(image)).toBeNull();
  });
});

const watched = (pk: string, sk: string, rest: object) => ({ pk, sk, ...rest });
const POSTER = URL_OF('w300_and_h450_bestv2', '/p1.jpg');

const setup = () => {
  const user = `USER#${USER_ID}`;
  db.seed('Watched', [
    watched(user, 'SERIES#1#S1E1', { posterImage: POSTER, title: 'A' }),
    watched(user, 'SERIES#2#S1E1', {
      posterImage: POSTER,
      posterPath: '',
      title: 'B',
    }),
    // has its path: not touched
    watched(user, 'SERIES#3#S1E1', {
      posterImage: POSTER,
      posterPath: '/kept.jpg',
    }),
    // not a series row
    watched(user, 'OTHER#1', { posterImage: POSTER }),
  ]);
  db.seed('Lists', [
    watched(user, 'LIST#WATCHLIST#4', {
      posterImage: URL_OF('original', '/p4.png'),
      status: 'x',
    }),
    // no path to derive: reported, not written
    watched(user, 'LIST#FAVOURITES#5', { posterImage: 'not a url' }),
    watched(user, 'PARKED#WATCHLIST#6', {
      item: { id: 6, posterImage: POSTER, title: 'C' },
      parkedAt: 1,
    }),
    watched(user, 'PARKED#WATCHLIST#7', {
      item: { id: 7, posterImage: POSTER, posterPath: '/kept.jpg' },
    }),
  ]);
};

const snapshot = () => ({
  Lists: db.dump('Lists'),
  Watched: db.dump('Watched'),
});

const user = `USER#${USER_ID}`;
// In the order the double scans (by key); a real Scan has none
const PLAN = [
  {
    pk: user,
    posterImage: POSTER,
    posterPath: '/p1.jpg',
    sk: 'SERIES#1#S1E1',
    table: 'Watched',
  },
  {
    pk: user,
    posterImage: POSTER,
    posterPath: '/p1.jpg',
    sk: 'SERIES#2#S1E1',
    table: 'Watched',
  },
  {
    pk: user,
    posterImage: 'not a url',
    posterPath: null,
    sk: 'LIST#FAVOURITES#5',
    table: 'Lists',
  },
  {
    pk: user,
    posterImage: URL_OF('original', '/p4.png'),
    posterPath: '/p4.png',
    sk: 'LIST#WATCHLIST#4',
    table: 'Lists',
  },
  {
    pk: user,
    posterImage: POSTER,
    posterPath: '/p1.jpg',
    sk: 'PARKED#WATCHLIST#6',
    table: 'Lists',
  },
];

describe('backfillPosterPath (the one-off posterPath for stored posterImage)', () => {
  it('a dry run plans every item without a path and writes nothing', async () => {
    setup();
    const before = snapshot();
    expect(await backfillPosterPath({ write: false })).toEqual({
      rows: PLAN,
      written: 0,
    });
    expect(snapshot()).toEqual(before);
  });

  it('writes only posterPath, on the items that can have one', async () => {
    setup();
    const before = snapshot();
    expect(await backfillPosterPath({ write: true })).toEqual({
      rows: PLAN,
      written: 4,
    });
    const after = snapshot();
    const changed = (table: 'Watched' | 'Lists') =>
      after[table].filter(
        (item, i) => JSON.stringify(item) !== JSON.stringify(before[table][i]),
      );
    // every written item differs from before by the one attribute alone
    expect(after.Watched.find((i) => i.sk === 'SERIES#1#S1E1')).toEqual({
      ...before.Watched.find((i) => i.sk === 'SERIES#1#S1E1'),
      posterPath: '/p1.jpg',
    });
    expect(after.Watched.find((i) => i.sk === 'SERIES#2#S1E1')).toEqual({
      ...before.Watched.find((i) => i.sk === 'SERIES#2#S1E1'),
      posterPath: '/p1.jpg',
    });
    expect(after.Lists.find((i) => i.sk === 'LIST#WATCHLIST#4')).toEqual({
      ...before.Lists.find((i) => i.sk === 'LIST#WATCHLIST#4'),
      posterPath: '/p4.png',
    });
    expect(after.Lists.find((i) => i.sk === 'PARKED#WATCHLIST#6')).toEqual({
      ...before.Lists.find((i) => i.sk === 'PARKED#WATCHLIST#6'),
      item: { id: 6, posterImage: POSTER, posterPath: '/p1.jpg', title: 'C' },
    });
    expect(changed('Watched')).toHaveLength(2);
    expect(changed('Lists')).toHaveLength(2);
  });

  it('a rerun finds only what has no path and writes nothing', async () => {
    setup();
    await backfillPosterPath({ write: true });
    expect(await backfillPosterPath({ write: true })).toEqual({
      rows: [PLAN[2]],
      written: 0,
    });
  });

  it('leaves an item alone that gained a path since it was read', async () => {
    setup();
    // the scan found it; a member's own write set the path before our update
    const original = db.send.bind(db);
    let raced = false;
    db.send = (async (command: { constructor: { name: string } }) => {
      if (command.constructor.name === 'UpdateItemCommand' && !raced) {
        raced = true;
        db.seed('Watched', [
          watched(user, 'SERIES#1#S1E1', {
            posterImage: POSTER,
            posterPath: '/theirs.jpg',
            title: 'A',
          }),
        ]);
      }
      return original(command as never);
    }) as typeof db.send;
    try {
      const report = await backfillPosterPath({ write: true });
      expect(report.written).toBe(3);
    } finally {
      db.send = original;
    }
    expect(
      db.dump('Watched').find((i) => i.sk === 'SERIES#1#S1E1')?.posterPath,
    ).toBe('/theirs.jpg');
  });
});
