import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { secretFromCookies } from '@/lib/connections/jar';
import type {
  PageCursor,
  ServiceReader,
  SweepPlan,
} from '@/lib/connections/reader';
import { disneyReader } from '@/lib/disney/reader';
import { toSecret } from '@/lib/disney/secret';
import { hbomaxReader } from '@/lib/hbomax/reader';
import { paramountReader } from '@/lib/paramount/reader';

import { ACCESS_TOKEN, fakeDisney, filmTile } from './fakeDisney';
import { BEARER, fakeHbo } from './fakeHbo';
import { fakeParamount, MEMBER_ID, paramountJar } from './fakeParamount';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));
vi.mock('@/lib/connections/pace', () => ({
  createPacer: () => async () => {},
}));

/**
 * What one member's sync costs each service, in requests, for a typical
 * member: three shows watched lately, two of them on Continue Watching,
 * a dozen plays. Markets the size the research measured (HBO Max about
 * 19,900 episodes and films, Disney+ about 15,000 titles), with the titles
 * new since the member's last sync (`NEW`, a guess at three days' worth),
 * listed before the member's run: the listing is the market's, shared, not
 * the member's. New titles cost one more HBO Max call per 100, one more
 * Disney+ call per 1,000.
 *
 * Before: every night asked about the whole market (the full sweep, still
 * the first sync's and the weekly night's). After: HBO Max's nights ask about
 * the member's candidates only. Disney+ is manual-sync only (no night): every
 * Sync now reads everything, a small constant that leaves no lag.
 */

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const LISTED_AT = Date.parse('2026-11-20T04:00:00Z');
/** Past Disney+'s weekly rebuild and HBO Max's refresh: both list what's new */
const NIGHT = LISTED_AT + 8 * DAY;
const NEW = 150;
const MEMBER_SHOWS = ['a', 'b', 'c'] as const;
const EPISODES = 10;

const nightly = (
  shows: ReadonlyArray<string>,
  titles: ReadonlyArray<string> = [],
): SweepPlan => ({
  full: false,
  newSince: NIGHT - 3 * DAY,
  shows,
  titles,
});
/** On the member's tvseri.es watchlist or In progress: two of five on HBO Max */
const WATCHLIST = [
  'Show D',
  'Show E',
  'Elsewhere 1',
  'Elsewhere 2',
  'Elsewhere 3',
];
/** The market's shows: the research counted episodes, not shows */
const FILLER_SHOWS = 1500;
const FULL: SweepPlan = {
  full: true,
  newSince: null,
  shows: [],
  titles: [],
};

/** Opens and reads every page, as one night's run does: its requests */
const night = async (
  reader: ServiceReader,
  secret: string,
  plan: SweepPlan,
  calls: () => number,
  /** The market's listing, read over steps: the night before */
  listing = false,
  profileId = 'profile-alex',
) => {
  const from = calls();
  let page = 0;
  let cursor: PageCursor | null | undefined;
  steps: for (let step = 0; step < 20; step++) {
    const opened = await reader.open(secret, profileId, plan);
    if (!opened.ok) {
      throw new Error(opened.reason);
    }
    for (;;) {
      const read = await opened.session.readPage(page, {
        from: cursor,
        hasTime: () => true,
      });
      if (!read.ok) {
        throw new Error(read.reason);
      }
      if ('walking' in read) {
        if (!listing) {
          throw new Error('listed tonight: not one member’s cost');
        }
        continue steps;
      }
      if (!read.page.more || !read.next) {
        return calls() - from;
      }
      cursor = read.next;
      page += 1;
    }
  }
  throw new Error('never read to the end');
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(LISTED_AT);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('one member’s night, in requests', () => {
  it('HBO Max: 205 before, 7 after', async () => {
    const hbo = fakeHbo();
    vi.stubGlobal('fetch', hbo.fetch);
    const span = 10 * 365 * DAY;
    for (let n = 0; n < FILLER_SHOWS; n++) {
      hbo.state.shows.set(`show-filler-${n}`, `Filler ${n}`);
    }
    for (let n = 0; n < 19_850; n++) {
      hbo.state.videos.push({
        episodeNumber: n,
        firstAvailable: LISTED_AT - span + Math.floor((n * span) / 19_870),
        id: `filler-${n}`,
        name: `Filler ${n}`,
        seasonNumber: 1,
        showId: `show-filler-${n % FILLER_SHOWS}`,
        videoType: n % 23 === 0 ? 'MOVIE' : 'EPISODE',
      });
    }
    for (const show of [...MEMBER_SHOWS, 'd', 'e']) {
      hbo.state.shows.set(`show-${show}`, `Show ${show.toUpperCase()}`);
      for (let n = 1; n <= EPISODES; n++) {
        hbo.state.videos.push({
          episodeNumber: n,
          firstAvailable: LISTED_AT - 400 * DAY,
          id: `${show}-${n}`,
          name: `Episode ${n}`,
          seasonNumber: 1,
          showId: `show-${show}`,
          videoType: 'EPISODE',
        });
        if (n <= 4 && show !== 'd' && show !== 'e') {
          hbo.state.markers.set(`${show}-${n}`, {
            created: new Date(NIGHT - n * DAY).toISOString(),
            position: 3300,
            runtime: 3360,
          });
        }
      }
    }
    hbo.state.continueWatching.push('a-5', 'b-5');
    const calls = () => hbo.state.calls.length;
    // The market's listing, shared: before any member's night
    await night(hbomaxReader, BEARER, FULL, calls, true);
    for (let n = 0; n < NEW; n++) {
      hbo.state.videos.push({
        episodeNumber: null,
        firstAvailable: NIGHT - 3 * DAY + n * 60_000,
        id: `new-${n}`,
        name: `New ${n}`,
        seasonNumber: null,
        showId: null,
        videoType: 'MOVIE',
      });
    }
    vi.setSystemTime(NIGHT);
    // The market's shows (names + season links) refresh once a day alongside the
    // video listing: 20 shows a request, shared across every member.
    // Open 3 for each of 3 steps (9) + the new titles' listing (150 films: 8
    // pages, episodes 1) + the market's shows (1,505 series: 76 pages,
    // miniseries 1) + markers 201 + naming 1
    const refresh = await night(hbomaxReader, BEARER, FULL, calls, true);
    expect(refresh).toBe(9 + 8 + 1 + 76 + 1 + 201 + 1);
    const plan = nightly(
      MEMBER_SHOWS.map((show) => `show-${show}`),
      WATCHLIST,
    );

    const before = await night(hbomaxReader, BEARER, FULL, calls);
    const from = calls();
    const after = await night(hbomaxReader, BEARER, plan, calls);
    const asked = hbo.state.calls
      .slice(from)
      .filter(({ pathname }) => pathname.startsWith('/markers/'))
      .flatMap((url) =>
        decodeURIComponent(url.pathname.split('/').at(-1) ?? '').split(','),
      );
    expect(asked).toHaveLength(200);
    expect(asked).toEqual(expect.arrayContaining(['d-1', 'e-10', 'new-0']));
    // Open (bootstrap, /users/me, profile) 3 + markers 201 + naming 1
    expect(before).toBe(205);
    // Open 3 + Continue Watching 1 + markers 2 (its 3 shows' 30 titles, the
    // watchlist's 2 shows' 20, 150 new) + naming 1
    expect(after).toBe(7);
  });

  // A manual-sync service: no night of its own, the same sweep at every
  // Sync now, read with the token the member's browser handed over
  it('Disney+: 17 a Sync now, a full sweep', async () => {
    const disney = fakeDisney();
    vi.stubGlobal('fetch', disney.fetch);
    disney.seedNavigation();
    for (let n = 0; n < 300; n++) {
      disney.addSeries(`series-filler-${n}`, `Filler ${n}`, [49]);
    }
    for (const show of MEMBER_SHOWS) {
      const series = disney.addSeries(`series-${show}`, `Show ${show}`, [
        EPISODES,
      ]);
      for (const [at, episode] of (
        series.seasons[0]?.episodes ?? []
      ).entries()) {
        if (at < 4) {
          disney.play(episode.pid, {
            percent: 100,
            playhead: 0,
            secondsRemaining: 0,
            timestamp: new Date(NIGHT - (at + 1) * DAY).toISOString(),
          });
        }
      }
    }
    for (const show of ['a', 'b']) {
      disney.state.continueWatching.push({
        durationMs: 1_500_000,
        episode: { episode: 5, season: 1, title: `Show ${show} episode 5` },
        id:
          disney.state.series.get(`series-${show}`)?.seasons[0]?.episodes[4]
            ?.pid ?? '',
        lastEngagement: NIGHT,
        percent: 0,
        seriesId: `series-${show}`,
        title: `Show ${show}`,
      });
    }
    const calls = () => disney.state.calls.length;
    const token = () =>
      toSecret({
        accessToken: ACCESS_TOKEN,
        country: 'GB',
        expiresAt: Date.now() + 3_600_000,
        kids: false,
      });
    await night(disneyReader, token(), FULL, calls, true);
    disney.addToHome(
      ...Array.from({ length: NEW }, (_, n) =>
        filmTile(`film-new-${n}`, `New ${n}`),
      ),
    );
    vi.setSystemTime(NIGHT);
    await night(disneyReader, token(), FULL, calls, true);

    const before = await night(disneyReader, token(), FULL, calls);
    const after = await night(
      disneyReader,
      token(),
      nightly(MEMBER_SHOWS.map((show) => `series-${show}`)),
      calls,
    );
    // Open (profile) 1 + Continue Watching 1 + userState 15
    expect(before).toBe(17);
    // Its reader reads everything every time
    expect(after).toBe(17);
  });

  /**
   * Paramount+'s market as measured (UK, 30 Nov 2026): 504 shows, 625 films.
   * A night is the profile, every show's records 20 a request (the server's
   * alias cap), and one date query per 100 started episodes and films: no lag,
   * nothing to candidate. The episode lists that name the plays are shared and
   * kept, read again only for a new episode.
   */
  it('Paramount+: 34 every night, a full read; the first sync 65', async () => {
    const paramount = fakeParamount();
    vi.stubGlobal('fetch', paramount.fetch);
    for (let n = 0; n < 501; n++) {
      paramount.addShow(`filler-${n}`, `Filler ${n}`, 12);
    }
    for (let n = 0; n < 625; n++) {
      paramount.state.films.push(`film-${n}`);
    }
    for (const show of MEMBER_SHOWS) {
      paramount.addShow(`show-${show}`, `Show ${show}`, EPISODES);
      for (let n = 1; n <= 4; n++) {
        paramount.play(`show-${show}-e${n}`, 2700, NIGHT - n * DAY);
      }
    }
    paramount.play('film-3', 5400, NIGHT - 5 * DAY);
    paramount.play('film-9', 5400, NIGHT - 6 * DAY);
    const calls = () => paramount.state.calls.length;
    const secret = secretFromCookies(paramountJar());
    const profile = String(MEMBER_ID);
    const first = await night(
      paramountReader,
      secret,
      FULL,
      calls,
      true,
      profile,
    );
    vi.setSystemTime(NIGHT);
    // The market listed again for the day, shared: before any member's night
    await night(paramountReader, secret, FULL, calls, true, profile);
    const tonight = await night(
      paramountReader,
      secret,
      FULL,
      calls,
      false,
      profile,
    );
    const plan = nightly(MEMBER_SHOWS.map((show) => `show-${show}`));
    const withPlan = await night(
      paramountReader,
      secret,
      plan,
      calls,
      false,
      profile,
    );
    // Profile 1 + shows 26 (504 by 20) + dates 7 (12 episodes and 625 films by 100)
    expect(tonight).toBe(34);
    expect(withPlan).toBe(34);
    // A step that lists hands over: profile 1 + listing 27 (shows 1 + 11,
    // films 1 + 14), then the night's 34 + the 3 played shows' episode lists
    expect(first).toBe(65);

    // A heavy member: 1,000 episodes started across 501 shows. Their first
    // read names them through each show's episode list (shared, kept);
    // a night after costs 10 dates calls more than a typical member's
    for (let n = 0; n < 1000; n++) {
      paramount.play(
        `filler-${n % 501}-e${1 + Math.floor(n / 501)}`,
        2700,
        NIGHT - 40 * DAY,
      );
    }
    const heavyFirst = await night(
      paramountReader,
      secret,
      FULL,
      calls,
      false,
      profile,
    );
    expect(heavyFirst).toBe(44 + 501);
    const heavy = await night(
      paramountReader,
      secret,
      FULL,
      calls,
      false,
      profile,
    );
    expect(heavy).toBe(44);
  });
});
