import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  PageCursor,
  ServiceReader,
  SweepPlan,
} from '@/lib/connections/reader';
import { disneyReader } from '@/lib/disney/reader';
import { hbomaxReader } from '@/lib/hbomax/reader';

import { fakeDisney } from './fakeDisney';
import { BEARER, fakeHbo } from './fakeHbo';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));
vi.mock('@/lib/connections/pace', () => ({
  createPacer: () => async () => {},
}));

/**
 * What one member's night costs each service, in requests, for a typical
 * member: three shows watched lately, two of them on Continue Watching,
 * a dozen plays. Markets the size the research measured (HBO Max about
 * 19,900 episodes and films, Disney+ about 15,000 titles), listed the night
 * before: the listing is the market's, shared, not the member's.
 *
 * Before: every night asked about the whole market (the full sweep, still
 * the first sync's and the weekly night's). After: a night asks about the
 * member's candidates only.
 */

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const LISTED_AT = Date.parse('2026-11-20T04:00:00Z');
const NIGHT = LISTED_AT + 12 * HOUR;
const MEMBER_SHOWS = ['a', 'b', 'c'] as const;
const EPISODES = 10;

const nightly = (shows: ReadonlyArray<string>): SweepPlan => ({
  full: false,
  newSince: NIGHT - 3 * DAY,
  shows,
});
const FULL: SweepPlan = { full: true, newSince: null, shows: [] };

/** Opens and reads every page, as one night's run does: its requests */
const night = async (
  reader: ServiceReader,
  secret: string,
  plan: SweepPlan,
  calls: () => number,
  /** The market's listing, read over steps: the night before */
  listing = false,
) => {
  const from = calls();
  let page = 0;
  let cursor: PageCursor | null | undefined;
  steps: for (let step = 0; step < 20; step++) {
    const opened = await reader.open(secret, 'profile-koen', plan);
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
  it('HBO Max: 203 before, 6 after', async () => {
    const hbo = fakeHbo();
    vi.stubGlobal('fetch', hbo.fetch);
    const span = 10 * 365 * DAY;
    hbo.state.shows.set('show-filler', 'Filler');
    for (let n = 0; n < 19_870; n++) {
      hbo.state.videos.push({
        episodeNumber: n,
        firstAvailable: LISTED_AT - span + Math.floor((n * span) / 19_870),
        id: `filler-${n}`,
        name: `Filler ${n}`,
        seasonNumber: 1,
        showId: 'show-filler',
        videoType: n % 23 === 0 ? 'MOVIE' : 'EPISODE',
      });
    }
    for (const show of MEMBER_SHOWS) {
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
        if (n <= 4) {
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
    vi.setSystemTime(NIGHT);

    const before = await night(hbomaxReader, BEARER, FULL, calls);
    const after = await night(
      hbomaxReader,
      BEARER,
      nightly(MEMBER_SHOWS.map((show) => `show-${show}`)),
      calls,
    );
    // Open (bootstrap, /users/me, profile) 3 + markers 199 + naming 1
    expect(before).toBe(203);
    // Open 3 + Continue Watching 1 + markers 1 + naming 1
    expect(after).toBe(6);
  });

  it('Disney+: 18 before, 4 after', async () => {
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
    const token = () => [...disney.state.refreshTokens.keys()].at(-1) ?? '';
    await night(disneyReader, token(), FULL, calls, true);
    vi.setSystemTime(NIGHT);

    const before = await night(disneyReader, token(), FULL, calls);
    const after = await night(
      disneyReader,
      token(),
      nightly(MEMBER_SHOWS.map((show) => `series-${show}`)),
      calls,
    );
    // Open (refresh, profile) 2 + Continue Watching 1 + userState 15
    expect(before).toBe(18);
    // Open 2 + Continue Watching 1 + userState 1
    expect(after).toBe(4);
  });
});
