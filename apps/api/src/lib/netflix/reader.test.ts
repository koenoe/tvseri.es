import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { secretFromCookies } from '@/lib/connections/jar';

import { endsRun, takenBySync } from '../../../test/syncCutoff';

import { netflixReader } from './reader';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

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

const RENEWAL = 'NetflixId=renewed; Domain=.netflix.com; Path=/';

/** /browse with the profile on screen, renewing the session cookie on the way */
const browse = (userGuid: string | null) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          `<script>netflix = {"BUILD_IDENTIFIER":"v1"${userGuid ? `,"userGuid":"${userGuid}"` : ''}};</script>`,
          { headers: { 'content-type': 'text/html', 'set-cookie': RENEWAL } },
        ),
    ),
  );

describe('netflixReader.open', () => {
  it('stops on another profile than the linked one, keeping what /browse renewed', async () => {
    browse('BETHGUID0000000002');
    const opened = await netflixReader.open(SECRET, 'ALEXGUID0000000001');
    expect(opened).toMatchObject({ ok: false, reason: 'profile-changed' });
    expect('secret' in opened && opened.secret).toContain('renewed');
  });

  it('keeps what /browse renewed when the page changed', async () => {
    browse(null);
    const opened = await netflixReader.open(SECRET, 'ALEXGUID0000000001');
    expect(opened).toMatchObject({ ok: false, reason: 'changed' });
    expect('secret' in opened && opened.secret).toContain('renewed');
  });

  it('opens on the linked profile', async () => {
    browse('ALEXGUID0000000001');
    expect((await netflixReader.open(SECRET, 'ALEXGUID0000000001')).ok).toBe(
      true,
    );
  });
});

describe('netflixReader: a page against the sync’s cut-off', () => {
  const GUID = 'ALEXGUID0000000001';
  const DAY = 86_400_000;
  const T = Date.parse('2026-11-30T20:00:00Z');
  const STOP = T - 2 * DAY;

  const episode = (movieID: number, title: string, date: number) => ({
    date,
    episodeTitle: title,
    movieID,
    seasonDescriptor: 'Season 1',
    series: 900,
    seriesTitle: 'Show One',
    title,
  });
  const film = (movieID: number, date: number) => ({
    date,
    movieID,
    title: 'A Film',
  });

  /** Ids asked for positions, per call */
  let positionsAsked: number[][];
  /** Played partway: short of the credits */
  let partway: ReadonlySet<number>;

  const netflix = (items: ReadonlyArray<unknown>) =>
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string, init?: RequestInit) => {
        const url = new URL(input);
        if (url.pathname === '/browse') {
          return new Response(
            `<script>netflix = {"BUILD_IDENTIFIER":"v1","userGuid":"${GUID}"};</script>`,
            { headers: { 'content-type': 'text/html' } },
          );
        }
        if (url.pathname.startsWith('/nq/website/memberapi/')) {
          const [, ids] = JSON.parse(
            decodeURIComponent(String(init?.body).replace(/^path=/, '')),
          ) as [string, number[]];
          positionsAsked.push(ids);
          const videos = Object.fromEntries(
            ids.map((id) => [
              id,
              {
                bookmarkPosition: { value: partway.has(id) ? 600 : 2500 },
                creditsOffset: { value: 2400 },
                runtime: { value: 2600 },
              },
            ]),
          );
          return Response.json({ jsonGraph: { videos } });
        }
        return Response.json({
          jsonGraph: {
            aui: {
              viewingActivity: {
                value: {
                  profileInfo: { profileName: 'Alex' },
                  vhSize: items.length,
                  viewedItems: items,
                },
              },
            },
          },
        });
      }),
    );

  const firstPage = async (stopBefore?: number | null) => {
    const opened = await netflixReader.open(SECRET, GUID);
    if (!opened.ok) {
      throw new Error('not opened');
    }
    const read = await opened.session.readPage(0, {
      hasTime: () => true,
      stopBefore,
    });
    if (!read.ok || !('page' in read)) {
      throw new Error('not read');
    }
    return read.page.entries;
  };

  beforeEach(() => {
    positionsAsked = [];
    partway = new Set();
  });

  it('asks no positions for a page all before the cut-off, and ends the run on it', async () => {
    netflix([
      episode(11, 'Episode 3', STOP - DAY),
      film(12, STOP - 2 * DAY),
      episode(13, 'Episode 2', STOP - 3 * DAY),
    ]);
    const entries = await firstPage(STOP);
    expect(positionsAsked).toEqual([]);
    expect(endsRun(entries, STOP)).toBe(true);
    expect(takenBySync(entries, STOP)).toEqual([]);
  });

  it('asks positions only for the plays from the cut-off on: the sync takes the same entries', async () => {
    partway = new Set([2, 4]);
    const items = [
      episode(1, 'Episode 5', T),
      // Stopped short: suggested, never marked
      episode(2, 'Episode 4', T - DAY),
      film(3, T - DAY - 1),
      // The two-day re-read: still read whole
      episode(5, 'Episode 3', STOP + 1),
      // Before the cut-off: an unfinished film (left out when read whole)
      film(4, STOP - 1),
      episode(6, 'Episode 2', STOP - DAY),
    ];
    netflix(items);
    const whole = await firstPage(null);
    positionsAsked = [];
    const cut = await firstPage(STOP);

    expect(positionsAsked).toEqual([[1, 2, 3, 5]]);
    expect(takenBySync(cut, STOP)).toEqual(takenBySync(whole, STOP));
    expect(takenBySync(cut, STOP)).toHaveLength(4);
    expect(endsRun(cut, STOP)).toBe(true);
  });

  it('reads a first sync’s page whole, as without a cut-off', async () => {
    netflix([episode(1, 'Episode 5', T), episode(6, 'Episode 2', STOP - DAY)]);
    const entries = await firstPage(null);
    expect(positionsAsked).toEqual([[1, 6]]);
    expect(entries.every(({ row }) => row !== null)).toBe(true);
  });
});
