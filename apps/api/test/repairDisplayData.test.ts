import { NETFLIX_WATCH_PROVIDER } from '@tvseri.es/constants';
import { describe, expect, it } from 'vitest';
import { handler as watchedStream } from '@/lambdas/watched';
import { repairDisplayData } from '@/lib/repair/displayData';
import { db } from './db';
import { onTmdb, requestedUrls, resetRequests } from './fakeHttp';
import { fakeProviderCatalogue, fakeShow } from './fixtures/tmdb';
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

describe('repairDisplayData: the streaming services', () => {
  const FORGED_SERVICE = {
    logo: 'https://tracker.example/p.gif',
    logoPath: '/forged-logo.jpg',
    name: 'Visit spam.example',
  };
  const APPLE = { id: 2, logoPath: '/apple.jpg', name: 'Apple TV Store' };

  /** A watched row of the real show, episode 1, with a service */
  const watchedWith = (service: Readonly<Record<string, unknown>>) => ({
    episodeAirDate: '2020-01-01T00:00:00.000Z',
    episodeNumber: 1,
    episodeStillPath: '/still-1-1.jpg',
    episodeTitle: 'Episode 1',
    gsi1pk: `USER#${USER_ID}#SERIES#${SHOW}`,
    gsi1sk: 'S001#E001',
    pk: `USER#${USER_ID}`,
    posterPath: `/poster-${SHOW}.jpg`,
    runtime: 30,
    seasonNumber: 1,
    seriesId: SHOW,
    sk: `SERIES#${SHOW}#S001#E001`,
    slug: 'real-show',
    title: 'Real Show',
    userId: USER_ID,
    watchedAt: 1,
    ...service,
  });

  const seedServices = (service: Readonly<Record<string, unknown>>) => {
    fakeShow({
      id: SHOW,
      name: 'Real Show',
      seasons: [{ airDate: '2020-01-01', episodes: 2 }],
      status: 'Ended',
    });
    fakeProviderCatalogue([APPLE]);
    seedUser({
      watchProviders: [
        { color: '#000000', id: 8, ...FORGED_SERVICE },
        {
          color: '#111111',
          id: 2,
          logo: '',
          logoPath: '/apple.jpg',
          name: 'Apple TV Store',
        },
        { color: '#222222', id: 424_242, ...FORGED_SERVICE },
      ],
    });
    db.seed('Watched', [watchedWith(service)]);
  };

  it('gives watched rows and members’ lists TMDB’s name and logo, leaves services it doesn’t list, and a second run finds nothing', async () => {
    seedServices({
      watchProviderId: 8,
      watchProviderLogoPath: '/forged-logo.jpg',
      watchProviderName: 'Visit spam.example',
    });

    const dry = await repairDisplayData({ write: false });
    expect(dry).toMatchObject({
      fields: {
        watchProviderLogoPath: 1,
        watchProviderName: 1,
        watchProviders: 1,
      },
      services: 1,
      unknownProviders: [424_242],
      watchedItems: 1,
    });

    await repairDisplayData({ write: true });

    expect(byKey('Watched', `SERIES#${SHOW}#S001#E001`)).toMatchObject({
      watchProviderId: 8,
      watchProviderLogoPath: NETFLIX_WATCH_PROVIDER.logoPath,
      watchProviderName: 'Netflix',
    });
    const services = db.dump('Users')[0]?.watchProviders as ReadonlyArray<
      Record<string, unknown>
    >;
    expect(services).toEqual([
      expect.objectContaining({
        color: '#E50914',
        id: 8,
        logoPath: NETFLIX_WATCH_PROVIDER.logoPath,
        name: 'Netflix',
      }),
      // already TMDB's: kept as it was, colour too
      expect.objectContaining({ color: '#111111', id: 2 }),
      // TMDB doesn't list it: left for the owner to judge
      expect.objectContaining({ id: 424_242, name: 'Visit spam.example' }),
    ]);
    expect(await repairDisplayData({ write: true })).toMatchObject({
      services: 0,
      watchedItems: 0,
    });
  });

  it('re-places no show for a new service name, and clears the member’s stats', async () => {
    seedServices({
      watchProviderId: 8,
      watchProviderLogoPath: '/forged-logo.jpg',
      watchProviderName: 'Visit spam.example',
    });
    db.seed('Lists', [{ ...listItem(USER_ID, 'IN_PROGRESS', SHOW, 999) }]);
    const allTime = `CACHE#stats:${USER_ID}:0:all-time:v3`;
    const records = await recordWrites(() =>
      repairDisplayData({ write: true }),
    );
    const lists = db.dump('Lists');
    resetRequests();

    await watchedStream(streamEvent(records));

    expect(records).toHaveLength(1);
    expect(db.dump('Lists')).toEqual(lists);
    expect(requestedUrls()).toEqual([]);
    expect(JSON.stringify(db.dump('Cache'))).toContain(allTime);
  });

  it('a new name that changes where an older row came from is no display-only change: the stream takes it in full', async () => {
    // An older row without a source reads as Plex by its service's name
    seedServices({
      watchProviderId: 2,
      watchProviderLogoPath: '/apple.jpg',
      watchProviderName: 'Plex',
    });
    // Surfaced by the nightly job: a full sync places it by its last watch
    db.seed('Lists', [{ ...listItem(USER_ID, 'IN_PROGRESS', SHOW, 999) }]);
    const records = await recordWrites(() =>
      repairDisplayData({ write: true }),
    );
    const lists = db.dump('Lists');

    await watchedStream(streamEvent(records));

    expect(
      byKey('Watched', `SERIES#${SHOW}#S001#E001`)?.watchProviderName,
    ).toBe('Apple TV Store');
    expect(db.dump('Lists')).not.toEqual(lists);
  });
});
