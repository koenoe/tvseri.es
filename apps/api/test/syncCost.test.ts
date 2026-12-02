import { afterAll, describe, expect, it, vi } from 'vitest';

import { appleTvReader } from '@/lib/appletv/reader';
import { bbcReader } from '@/lib/bbc/reader';
import { secretFromCookies } from '@/lib/connections/jar';
import type { ServiceReader } from '@/lib/connections/reader';
import { netflixReader } from '@/lib/netflix/reader';
import { primeReader } from '@/lib/prime/reader';

import {
  addEpisodes,
  fakeFetch as appleFetch,
  episodeOf,
  FAKE_MEMBER_TOKEN,
  fakeApple,
  IPLAYER_CHANNEL,
  played,
} from './fakeApple';
import { readRun } from './syncCutoff';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));
vi.mock('@/lib/connections/pace', () => ({
  createPacer: () => async () => {},
  humanPauseMs: () => 0,
}));
vi.mock('@/lib/bbc/clientKey', () => ({
  clientKey: async () => 'FakeKey123abc',
  dropClientKey: () => {},
}));

/**
 * What one nightly run asks each service, for a member who watched nothing
 * new since the last run (quiet) and one who watched three episodes
 * (active): every request the reader makes, by kind, from opening the
 * session to the page the run ends on. The history is a play a day for
 * months, as a regular viewer's; the cut-off is two days before the last
 * synced play, as the sync sets it. The numbers are printed for the record
 * and held here, so a reader that starts reading more shows up.
 */

const DAY = 86_400_000;
const HOUR = 3_600_000;
/** The last synced play */
const T = Date.parse('2026-11-29T20:00:00Z');
const STOP = T - 2 * DAY;
/** Three plays since the last run, the newest first */
const NEW = [T + 3 * HOUR, T + 2 * HOUR, T + HOUR];

type Counts = Readonly<Record<string, number>>;

const measured: Record<string, Counts> = {};

afterAll(() => {
  console.log(`Requests per nightly run\n${JSON.stringify(measured, null, 2)}`);
});

/** Counts each request by `kindOf` (null: not counted), answering with `answer` */
const countingFetch = (
  kindOf: (url: URL) => string | null,
  answer: (url: URL, init?: RequestInit) => Response | Promise<Response>,
) => {
  const counts: Record<string, number> = {};
  vi.stubGlobal('fetch', async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const kind = kindOf(url);
    if (kind) {
      counts[kind] = (counts[kind] ?? 0) + 1;
    }
    return answer(url, init);
  });
  return counts;
};

/** Opens a session on `reader` and reads one run to its end */
const run = async (
  reader: ServiceReader,
  secret: string,
  profileId: string,
) => {
  const opened = await reader.open(secret, profileId);
  if (!opened.ok) {
    throw new Error(`not opened: ${opened.reason}`);
  }
  return readRun(opened.session, STOP);
};

/** A play a day back from `T`, `count` of them, after `fresh` new ones */
const history = (fresh: ReadonlyArray<number>, count: number) => [
  ...fresh,
  ...Array.from({ length: count }, (_, day) => T - day * DAY),
];

describe('Netflix', () => {
  const GUID = 'ALEXGUID0000000001';
  const SECRET = secretFromCookies([
    {
      domain: '.netflix.com',
      expiresDate: null,
      httpOnly: true,
      name: 'NetflixId',
      path: '/',
      sameSite: null,
      secure: true,
      value: 'session-value',
    },
  ]);
  /** Netflix answers about 20 a page */
  const PER_PAGE = 20;

  const nightly = async (fresh: ReadonlyArray<number>) => {
    const items = history(fresh, 90).map((date, at) => ({
      date,
      episodeTitle: `Episode ${at + 1}`,
      movieID: at + 1,
      seasonDescriptor: 'Season 1',
      series: 900,
      seriesTitle: 'Show One',
      title: `Episode ${at + 1}`,
    }));
    let idsAsked = 0;
    const counts = countingFetch(
      (url) =>
        url.pathname === '/browse'
          ? 'browse'
          : url.pathname.startsWith('/nq/')
            ? 'positions'
            : 'history page',
      async (url, init) => {
        if (url.pathname === '/browse') {
          return new Response(
            `<script>netflix = {"BUILD_IDENTIFIER":"v1","userGuid":"${GUID}"};</script>`,
            { headers: { 'content-type': 'text/html' } },
          );
        }
        if (url.pathname.startsWith('/nq/')) {
          const [, ids] = JSON.parse(
            decodeURIComponent(String(init?.body).replace(/^path=/, '')),
          ) as [string, number[]];
          idsAsked += ids.length;
          const videos = Object.fromEntries(
            ids.map((id) => [
              id,
              {
                bookmarkPosition: { value: 2500 },
                creditsOffset: { value: 2400 },
                runtime: { value: 2600 },
              },
            ]),
          );
          return Response.json({ jsonGraph: { videos } });
        }
        const [, , page] = JSON.parse(
          url.searchParams.get('callPath') ?? '[]',
        ) as [string, string, number];
        const viewedItems = items.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
        return Response.json({
          jsonGraph: {
            aui: {
              viewingActivity: {
                value: {
                  profileInfo: { profileName: 'Alex' },
                  vhSize: items.length,
                  viewedItems,
                },
              },
            },
          },
        });
      },
    );
    const { taken } = await run(netflixReader, SECRET, GUID);
    return {
      counts: { ...counts, 'ids asked for positions': idsAsked },
      taken,
    };
  };

  it('a quiet member: one history page, positions for the re-read window only', async () => {
    const { counts, taken } = await nightly([]);
    measured['Netflix, quiet'] = counts;
    expect(taken).toHaveLength(3);
    expect(counts).toEqual({
      browse: 1,
      'history page': 1,
      'ids asked for positions': 3,
      positions: 1,
    });
  });

  it('an active member: the same calls, three more ids', async () => {
    const { counts, taken } = await nightly(NEW);
    measured['Netflix, active'] = counts;
    expect(taken).toHaveLength(6);
    expect(counts).toEqual({
      browse: 1,
      'history page': 1,
      'ids asked for positions': 6,
      positions: 1,
    });
  });
});

describe('BBC iPlayer', () => {
  const JAR = secretFromCookies([
    {
      domain: '.bbc.co.uk',
      expiresDate: null,
      httpOnly: true,
      name: 'ckns_atkn',
      path: '/',
      sameSite: null,
      secure: true,
      value: 'session-value',
    },
  ]);
  const PER_PAGE = 100;

  /** Every fifth episode has left iPlayer: only /programmes knows it */
  const onIplayer = (pid: string) => Number(pid.slice(1)) % 5 !== 0;

  const nightly = async (fresh: ReadonlyArray<number>) => {
    const plays = history(fresh, 150).map((at, index) => ({
      action: 'ended',
      actionContext: `urn:bbc:tv:version_offset:p0v${index}#3500`,
      activityType: 'plays',
      created: new Date(at).toISOString().replace('.000', ''),
      resourceDomain: 'tv',
      resourceId: `m${String(index).padStart(7, '0')}`,
      resourceType: 'episode',
    }));
    const episode = (pid: string) => ({
      id: pid,
      parent_position: 1,
      subtitle: 'Series 1: 1. Arrival',
      title: 'Harbour Lights',
      tleo_id: 'b0show',
      versions: [{ duration: { value: 'PT59M' } }],
    });
    const counts = countingFetch(
      (url) =>
        url.hostname === 'activity.api.bbc.co.uk'
          ? 'history page'
          : url.hostname === 'ibl.api.bbc.co.uk'
            ? 'iPlayer catalogue'
            : url.pathname.startsWith('/programmes/')
              ? '/programmes'
              : null,
      (url) => {
        if (url.hostname === 'activity.api.bbc.co.uk') {
          const page = Number(url.searchParams.get('startIndex')) / PER_PAGE;
          const items = plays.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
          return items.length > 0
            ? Response.json({ items, pagination: {}, total: plays.length })
            : new Response(
                `myactivity.plays.invalidRequestParam : Invalid page parameters in request. StartIndex [${page * PER_PAGE}] is higher than the number of available activities [${plays.length}]`,
                { status: 400 },
              );
        }
        if (url.hostname === 'ibl.api.bbc.co.uk') {
          const ids = url.pathname.split('/episodes/')[1]?.split(',') ?? [];
          return Response.json({
            episodes: ids.filter(onIplayer).map(episode),
          });
        }
        if (url.pathname.startsWith('/programmes/')) {
          return Response.json({
            programme: {
              position: 1,
              title: 'Arrival',
              type: 'episode',
              versions: [{ canonical: 1, duration: 3540, pid: 'p0v' }],
            },
          });
        }
        return new Response(null, { status: 404 });
      },
    );
    const { taken } = await run(bbcReader, JAR, 'default');
    return { counts, taken };
  };

  it('a quiet member: the catalogues asked about the re-read window only', async () => {
    const { counts, taken } = await nightly([]);
    measured['BBC iPlayer, quiet'] = counts;
    expect(taken).toHaveLength(3);
    // One of the three has left iPlayer
    expect(counts).toEqual({
      '/programmes': 1,
      'history page': 1,
      'iPlayer catalogue': 1,
    });
  });

  it('an active member: the same, for three more plays', async () => {
    const { counts, taken } = await nightly(NEW);
    measured['BBC iPlayer, active'] = counts;
    expect(taken).toHaveLength(6);
    expect(counts).toEqual({
      '/programmes': 2,
      'history page': 1,
      'iPlayer catalogue': 1,
    });
  });

  it('a second member with the same episodes: /programmes not asked again, iPlayer only for the two it lacks', async () => {
    await nightly(NEW);
    const { counts } = await nightly(NEW);
    measured['BBC iPlayer, active, a second member'] = counts;
    expect(counts).toEqual({ 'history page': 1, 'iPlayer catalogue': 1 });
  });
});

describe('Prime Video', () => {
  const JAR = secretFromCookies([
    {
      domain: '.primevideo.com',
      expiresDate: null,
      httpOnly: true,
      name: 'at-main-av',
      path: '/',
      sameSite: null,
      secure: true,
      value: 'session-value',
    },
  ]);
  /** Titles a history page holds */
  const PER_PAGE = 20;
  /** The member rotates through as many shows, a season each */
  const SHOWS = 10;

  const gti = (n: number) =>
    `amzn1.dv.gti.${String(n).padStart(8, '0')}-aaaa-bbbb-cccc-dddddddddddd`;

  const nightly = async (fresh: ReadonlyArray<number>) => {
    // A play a day: show (day % SHOWS)'s next episode, under its season
    const titles = history(fresh, 120).map((time, day) => {
      const show = day % SHOWS;
      const episode = 1000 + day;
      return {
        children: [
          {
            gti: gti(episode),
            time,
            title: { href: null, text: `Episode ${day + 1}: Chapter` },
            titleType: 'episode',
          },
        ],
        gti: gti(show + 1),
        time,
        title: {
          href: `/detail/0DETAIL${show}/ref=atv_wh`,
          text: `Show ${show} - Season 1`,
        },
        titleType: 'season',
      };
    });
    const page = (at: number) => ({
      __type: 'atv.wps#ActivityHistoryPage',
      widgets: [
        { content: { links: [] }, widgetType: 'header' },
        {
          content: {
            content: {
              strings: {},
              titles: [
                {
                  date: 'November 29, 2026',
                  titles: titles.slice(at * PER_PAGE, (at + 1) * PER_PAGE),
                },
              ],
              ...((at + 1) * PER_PAGE < titles.length && {
                nextToken: `cursor-${at + 1}`,
              }),
            },
          },
          widgetType: 'watch-history',
        },
      ],
    });
    const counts = countingFetch(
      (url) =>
        url.pathname.startsWith('/detail/')
          ? 'season page'
          : url.pathname === '/api/getWatchHistorySettingsPage'
            ? 'history page'
            : null,
      (url) => {
        if (url.pathname.startsWith('/detail/')) {
          // Every episode played to the end
          const btf = Object.fromEntries(
            titles.map(({ children: [child] }) => [
              child?.gti,
              {
                primaryActions: [
                  { payload: { playback: { progress: 1, resumeTime: 0 } } },
                ],
              },
            ]),
          );
          return Response.json({
            body: { btf: { state: { action: { btf } } } },
          });
        }
        const args = url.searchParams.get('widgetArgs');
        const token = args
          ? (JSON.parse(args) as { nextToken: string }).nextToken
          : 'cursor-0';
        return Response.json(page(Number(token.split('-')[1])));
      },
    );
    const { taken } = await run(primeReader, JAR, 'default');
    return { counts, taken };
  };

  it('a quiet member: the season pages of the re-read window only', async () => {
    const { counts, taken } = await nightly([]);
    measured['Prime Video, quiet'] = counts;
    expect(taken).toHaveLength(3);
    expect(counts).toEqual({ 'history page': 1, 'season page': 3 });
  });

  it('an active member: those of three more plays', async () => {
    const { counts, taken } = await nightly(NEW);
    measured['Prime Video, active'] = counts;
    expect(taken).toHaveLength(6);
    expect(counts).toEqual({ 'history page': 1, 'season page': 6 });
  });
});

describe('Apple TV+', () => {
  const TED = { id: 'umc.cmc.ted', title: 'Ted Lasso' };
  const BLUEY = { id: 'umc.cmc.bluey', title: 'Bluey' };

  /**
   * Other apps' plays every day (the TV app lists them too); Apple TV+ only
   * the last synced play and the day before it, then one months back
   */
  const nightly = async (fresh: ReadonlyArray<number>) => {
    const apple = fakeApple();
    const ted = [
      ...fresh.map((at, index) =>
        episodeOf(`ted-2-${index + 1}`, TED, 2, index + 1, played(at)),
      ),
      episodeOf('ted-1-10', TED, 1, 10, played(T)),
      episodeOf('ted-1-9', TED, 1, 9, played(T - DAY)),
      episodeOf('ted-1-1', TED, 1, 1, played(T - 150 * DAY)),
    ];
    const others = Array.from({ length: 220 }, (_, day) =>
      episodeOf(
        `bluey-${day}`,
        BLUEY,
        1,
        day + 1,
        played(T - day * DAY - HOUR, { channelId: IPLAYER_CHANNEL }),
      ),
    );
    addEpisodes(apple, [...ted, ...others]);
    apple.shelf = [...ted, ...others]
      .map((episode) => ({
        at: episode.playEvent?.occurredAt ?? 0,
        id: episode.id,
      }))
      .sort((a, b) => b.at - a.at)
      .map(({ id }) => id);
    const answer = appleFetch(apple);
    vi.stubGlobal('fetch', answer);
    const { taken } = await run(appleTvReader, FAKE_MEMBER_TOKEN, 'default');
    const counts: Record<string, number> = {};
    for (const { url } of apple.requests) {
      const kind = url.pathname.includes('/shelves/')
        ? 'shelf page'
        : url.pathname.includes('personalized-flags')
          ? 'flags'
          : url.pathname.includes('/episodes')
            ? "a show's episodes"
            : 'opening (page, settings)';
      counts[kind] = (counts[kind] ?? 0) + 1;
    }
    return { counts, taken };
  };

  it('a quiet member: the shelf’s first page only', async () => {
    const { counts, taken } = await nightly([]);
    measured['Apple TV+, quiet'] = counts;
    expect(taken).toHaveLength(2);
    expect(counts).toEqual({
      flags: 1,
      'opening (page, settings)': 2,
      'shelf page': 1,
    });
  });

  it('an active member: the same', async () => {
    const { counts, taken } = await nightly(NEW);
    measured['Apple TV+, active'] = counts;
    expect(taken).toHaveLength(5);
    expect(counts).toEqual({
      flags: 1,
      'opening (page, settings)': 2,
      'shelf page': 1,
    });
  });
});
