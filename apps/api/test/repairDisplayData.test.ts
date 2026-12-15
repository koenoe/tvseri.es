import { describe, expect, it } from 'vitest';
import { handler as watchedStream } from '@/lambdas/watched';
import { repairDisplayData } from '@/lib/repair/displayData';
import { db } from './db';
import { onTmdb, requestedUrls, resetRequests } from './fakeHttp';
import { fakeShow } from './fixtures/tmdb';
import { listItem } from './library';
import { seedUser, USER_ID } from './seed';
import { recordWrites, streamEvent } from './stream';

/**
 * The one-off repair of rows stored before the API took what a row shows
 * from TMDB: every list item, parked watchlist copy and watched row gets the
 * show's (and a listed episode's) names and images as TMDB has them. Dry by
 * default; a second run changes nothing.
 */

const SHOW = 8301;
const UNKNOWN = 8302;

const FORGED = {
  posterPath: '/forged.jpg',
  slug: 'buy-now',
  title: 'Visit spam.example',
};

const seed = () => {
  fakeShow({
    id: SHOW,
    name: 'Real Show',
    seasons: [{ airDate: '2020-01-01', episodes: 2 }],
    status: 'Ended',
  });
  onTmdb(`/tv/${UNKNOWN}`, { status_message: 'nope' }, { status: 404 });
  const forgedItem = {
    ...listItem(USER_ID, 'WATCHLIST', SHOW),
    ...FORGED,
    gsi1sk: 'visit spam.example',
    status: 'Canceled',
  };
  db.seed('Lists', [
    forgedItem,
    {
      ...listItem(USER_ID, 'FAVORITES', SHOW),
      gsi1sk: 'real show',
      posterPath: `/poster-${SHOW}.jpg`,
      slug: 'real-show',
      status: 'Ended',
      title: 'Real Show',
    },
    {
      item: { ...forgedItem },
      parkedAt: 1,
      pk: `USER#${USER_ID}`,
      sk: `PARKED#WATCHLIST#${SHOW}`,
    },
    { ...listItem(USER_ID, 'WATCHLIST', UNKNOWN), ...FORGED },
  ]);
  const row = (seriesId: number, episodeNumber: number) => ({
    episodeAirDate: '1999-01-01',
    episodeNumber,
    episodeStillPath: '/forged-still.jpg',
    episodeTitle: 'Forged episode',
    gsi1pk: `USER#${USER_ID}#SERIES#${seriesId}`,
    gsi1sk: `S001#E00${episodeNumber}`,
    pk: `USER#${USER_ID}`,
    ...FORGED,
    runtime: 30,
    seasonNumber: 1,
    seriesId,
    sk: `SERIES#${seriesId}#S001#E00${episodeNumber}`,
    userId: USER_ID,
    watchedAt: 1,
  });
  // Episode 9: TMDB doesn't list it
  db.seed('Watched', [row(SHOW, 1), row(SHOW, 9), row(UNKNOWN, 1)]);
};

const byKey = (table: string, sk: string) =>
  db.dump(table).find((item) => item.sk === sk);

describe('repairDisplayData', () => {
  it('says what it would change and changes nothing without write', async () => {
    seed();
    const lists = db.dump('Lists');
    const watched = db.dump('Watched');

    const report = await repairDisplayData({ write: false });

    expect(report).toMatchObject({
      blanked: 1,
      // the watchlist item, its parked copy, and both watched rows; the
      // episode TMDB doesn't list keeps its runtime and loses its text
      fields: {
        episodeAirDate: 2,
        episodeStillPath: 2,
        episodeTitle: 2,
        gsi1sk: 2,
        posterPath: 4,
        slug: 4,
        status: 2,
        title: 4,
      },
      listItems: 2,
      series: 1,
      unknownSeries: [UNKNOWN],
      users: 1,
      watchedItems: 2,
      written: false,
    });
    expect(db.dump('Lists')).toEqual(lists);
    expect(db.dump('Watched')).toEqual(watched);
  });

  it('writes TMDB’s names and images, leaves unknown shows alone, and a second run finds nothing', async () => {
    seed();
    const unknownRow = byKey('Watched', `SERIES#${UNKNOWN}#S001#E001`);

    await repairDisplayData({ write: true });

    const real = {
      posterPath: `/poster-${SHOW}.jpg`,
      slug: 'real-show',
      title: 'Real Show',
    };
    expect(byKey('Lists', `LIST#WATCHLIST#ITEM#${SHOW}`)).toMatchObject({
      ...real,
      gsi1sk: 'real show',
      status: 'Ended',
    });
    expect(byKey('Lists', `PARKED#WATCHLIST#${SHOW}`)?.item).toMatchObject({
      ...real,
      gsi1sk: 'real show',
      status: 'Ended',
    });
    expect(byKey('Watched', `SERIES#${SHOW}#S001#E001`)).toMatchObject({
      ...real,
      episodeAirDate: '2020-01-01T00:00:00.000Z',
      episodeStillPath: '/still-1-1.jpg',
      episodeTitle: 'Episode 1',
    });
    // As a write stores an episode TMDB doesn't list: no text
    expect(byKey('Watched', `SERIES#${SHOW}#S001#E009`)).toMatchObject({
      ...real,
      episodeAirDate: '',
      episodeStillPath: null,
      episodeTitle: '',
    });
    expect(byKey('Watched', `SERIES#${UNKNOWN}#S001#E001`)).toEqual(unknownRow);

    expect(await repairDisplayData({ write: true })).toMatchObject({
      listItems: 0,
      watchedItems: 0,
    });
  });

  it('re-places nothing: the stream passes over a write that changed only what a row shows', async () => {
    seed();
    seedUser();
    // Surfaced by the nightly job: its place is not the last watch's
    const surfaced = { ...listItem(USER_ID, 'IN_PROGRESS', SHOW, 999) };
    db.seed('Lists', [surfaced]);
    const records = await recordWrites(() =>
      repairDisplayData({ write: true }),
    );
    const lists = db.dump('Lists');
    resetRequests();

    await watchedStream(streamEvent(records));

    expect(records.length).toBeGreaterThan(0);
    expect(db.dump('Lists')).toEqual(lists);
    expect(requestedUrls()).toEqual([]);
  });
});
