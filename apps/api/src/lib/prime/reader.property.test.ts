import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { secretFromCookies } from '@/lib/connections/jar';
import type { ReadFailure } from '@/lib/connections/reader';

import { primeReader } from './reader';

vi.mock('@/lib/connections/pace', () => ({
  createPacer: () => async () => {},
}));
vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));

fc.configureGlobal({ numRuns: 80, seed: 20261130 });

const ORIGIN = 'https://www.primevideo.com';
const T = 1_763_000_000_000;
const MIN = 60_000;
const JAR = [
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
];

const gti = (n: number) =>
  `amzn1.dv.gti.0000000${n}-aaaa-bbbb-cccc-dddddddddddd`;

const item = (
  titleType: string,
  text: string,
  n: number,
  time: number,
  extra: Record<string, unknown> = {},
) => ({
  gti: gti(n),
  imageSrc: 'https://images.example/x.jpg',
  time,
  title: { href: `/detail/0DETAIL${n}/ref=atv_wh`, text },
  titleType,
  ...extra,
});

const historyPage = (titles: ReadonlyArray<unknown>, nextToken?: string) => ({
  __type: 'atv.wps#ActivityHistoryPage',
  widgets: [
    { content: { links: [] }, widgetType: 'header' },
    {
      content: {
        content: {
          strings: {},
          titles: [{ date: 'November 11, 2026', titles }],
          ...(nextToken && { nextToken }),
        },
      },
      widgetType: 'watch-history',
    },
  ],
});

/** The season page's progress bars: every listed episode played to the end */
const detail = (episodes: ReadonlyArray<number>) => ({
  body: {
    btf: {
      state: {
        action: {
          btf: Object.fromEntries(
            episodes.map((n) => [
              gti(n),
              {
                primaryActions: [
                  { payload: { playback: { progress: 1, resumeTime: 0 } } },
                ],
              },
            ]),
          ),
        },
      },
    },
  },
});

const PAGE_0 = historyPage(
  [
    item('season', 'The Quiet Line - Season 2', 1, T, {
      children: [item('episode', 'Episode 5: Low Tide', 2, T)],
    }),
  ],
  'cursor-1',
);
const PAGE_1 = historyPage([
  item('season', 'Hollow Creek - Season 3', 5, T - 60 * MIN, {
    children: [item('episode', 'Episode 1: Arrival', 6, T - 60 * MIN)],
  }),
]);

const PAGE_URL = `${ORIGIN}/api/getWatchHistorySettingsPage`;
const pageUrl = (token: string) =>
  `${PAGE_URL}?widgetArgs=${encodeURIComponent(JSON.stringify({ nextToken: token }))}`;

/** Any way a request can go wrong at Prime Video */
type Fault =
  | Readonly<{ status: number }>
  | Readonly<{ location: string }>
  | 'reset'
  | 'timeout'
  | 'robot'
  | 'links-to-sign-in'
  | 'garbled';

const faultArb: fc.Arbitrary<Fault> = fc.oneof(
  fc
    .constantFrom(400, 401, 403, 404, 410, 429, 500, 502, 503)
    .map((status) => ({ status })),
  fc
    .constantFrom(
      'https://www.amazon.co.uk/ap/signin',
      'https://www.primevideo.com/ap/signin?x=1',
      'https://example.com/elsewhere',
      'http://www.primevideo.com/history',
    )
    .map((location) => ({ location })),
  fc.constantFrom<Fault>(
    'reset',
    'timeout',
    'robot',
    'links-to-sign-in',
    'garbled',
  ),
);

const answerOf = (fault: Fault): Response => {
  if (fault === 'reset') {
    throw new TypeError('fetch failed');
  }
  if (fault === 'timeout') {
    throw new DOMException('The operation timed out.', 'TimeoutError');
  }
  if (fault === 'robot') {
    return new Response('<title>Robot Check</title>', {
      headers: { 'content-type': 'text/html' },
    });
  }
  if (fault === 'links-to-sign-in') {
    return new Response('<a href="https://www.amazon.co.uk/ap/signin">x</a>', {
      headers: { 'content-type': 'text/html' },
    });
  }
  if (fault === 'garbled') {
    return new Response('{"widgets":[', {
      headers: { 'content-type': 'application/json' },
    });
  }
  if ('location' in fault) {
    return new Response(null, {
      headers: { location: fault.location },
      status: 302,
    });
  }
  return Response.json({}, { status: fault.status });
};

let answers: Map<string, () => Response>;
const asked: string[] = [];

beforeEach(() => {
  asked.length = 0;
  answers = new Map();
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url);
    const answer = answers.get(url);
    return answer ? answer() : new Response(null, { status: 404 });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const serve = (entries: ReadonlyArray<readonly [string, () => Response]>) => {
  answers = new Map(entries);
  asked.length = 0;
};

const healthy = (): Array<readonly [string, () => Response]> => [
  [PAGE_URL, () => Response.json(PAGE_0)],
  [pageUrl('cursor-1'), () => Response.json(PAGE_1)],
  [`${ORIGIN}/detail/0DETAIL1`, () => Response.json(detail([2]))],
  [`${ORIGIN}/detail/0DETAIL5`, () => Response.json(detail([6]))],
];

const open = async () => {
  const opened = await primeReader.open(secretFromCookies(JAR), 'default');
  if (!opened.ok) {
    throw new Error('not opened');
  }
  return opened.session;
};

const always = () => true;

describe('a stored Prime Video cursor (property)', () => {
  it('that fails in any way is forgotten: the page is read by walking from the first', async () => {
    await fc.assert(
      fc.asyncProperty(faultArb, async (fault) => {
        serve([...healthy(), [pageUrl('stale'), () => answerOf(fault)]]);
        const read = await (await open()).readPage(1, {
          from: { page: 1, token: 'stale' },
          hasTime: always,
        });
        serve(healthy());
        const walked = await (await open()).readPage(1, { hasTime: always });
        expect(read).toEqual(walked);
      }),
    );
  });

  it('when the first page fails too, says only what the first page said', async () => {
    await fc.assert(
      fc.asyncProperty(faultArb, faultArb, async (cursorFault, firstFault) => {
        serve([
          ...healthy(),
          [pageUrl('stale'), () => answerOf(cursorFault)],
          [PAGE_URL, () => answerOf(firstFault)],
        ]);
        const read = await (await open()).readPage(1, {
          from: { page: 1, token: 'stale' },
          hasTime: always,
        });
        serve([...healthy(), [PAGE_URL, () => answerOf(firstFault)]]);
        const first = await (await open()).readPage(0, { hasTime: always });
        expect(read).toEqual(first);
      }),
    );
  });
});

describe('a season page that fails (property)', () => {
  it('never signs the connection out unless it bounces to Amazon’s sign-in', async () => {
    await fc.assert(
      fc.asyncProperty(faultArb, async (fault) => {
        serve([
          ...healthy(),
          [`${ORIGIN}/detail/0DETAIL1`, () => answerOf(fault)],
        ]);
        const read = await (await open()).readPage(0, { hasTime: always });
        const bouncesToSignIn =
          typeof fault === 'object' &&
          'location' in fault &&
          fault.location.startsWith('https://') &&
          fault.location.includes('/ap/signin');
        if (!read.ok && !bouncesToSignIn) {
          expect((read as ReadFailure).reason).not.toBe('signed-out');
        }
      }),
    );
  });
});

describe('linking (property)', () => {
  it('reads only the history page and the profile, never a season page', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.record({
            episodes: fc.integer({ max: 3, min: 1 }),
            n: fc.integer({ max: 9, min: 1 }),
          }),
          { maxLength: 4 },
        ),
        async (seasons) => {
          const titles = seasons.map(({ episodes, n }, at) =>
            item('season', `Show ${n} - Season ${at + 1}`, n, T - at * MIN, {
              children: Array.from({ length: episodes }, (_, e) =>
                item(
                  'episode',
                  `Episode ${e + 1}: Name`,
                  10 * n + e,
                  T - at * MIN,
                ),
              ),
            }),
          );
          serve([[PAGE_URL, () => Response.json(historyPage(titles))]]);
          await primeReader.link(JAR);
          expect(asked.filter((url) => url.includes('/detail/'))).toEqual([]);
        },
      ),
      { numRuns: 30 },
    );
  });
});

type Title =
  | Readonly<{ kind: 'movie'; n: number }>
  | Readonly<{ kind: 'garbage'; n: number }>
  | Readonly<{
      kind: 'season';
      n: number;
      text: string;
      episodes: ReadonlyArray<number>;
      detail: 'ok' | 401 | 404;
    }>;

const titleArb: fc.Arbitrary<Title> = fc.oneof(
  fc.record({
    kind: fc.constant('movie' as const),
    n: fc.integer({ max: 9, min: 1 }),
  }),
  fc.record({
    kind: fc.constant('garbage' as const),
    n: fc.integer({ max: 19, min: 10 }),
  }),
  fc.record({
    detail: fc.constantFrom('ok' as const, 401 as const, 404 as const),
    episodes: fc.uniqueArray(fc.integer({ max: 4, min: 0 }), { maxLength: 3 }),
    kind: fc.constant('season' as const),
    n: fc.integer({ max: 9, min: 1 }),
    text: fc.constantFrom('The Quiet Line - Season 2', 'Season 3', 'Odd Title'),
  }),
);

describe('a history page (property)', () => {
  it('keeps every film and episode it lists, newest first; only a page with nothing in shape has changed', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(titleArb, {
          maxLength: 5,
          selector: (title) => title.n,
        }),
        async (titles) => {
          const raw = titles.map((title, at) => {
            const time = T - at * 7 * MIN;
            if (title.kind === 'garbage') {
              return { nothing: 'here' };
            }
            if (title.kind === 'movie') {
              return item('movie', `Film ${title.n}`, title.n, time);
            }
            return item('season', title.text, title.n, time, {
              children: title.episodes.map((e) =>
                item(
                  'episode',
                  `Episode ${e}: Name ${e}`,
                  10 * title.n + e,
                  time - e * MIN,
                ),
              ),
            });
          });
          serve([
            [PAGE_URL, () => Response.json(historyPage(raw))],
            ...titles.flatMap(
              (title): Array<readonly [string, () => Response]> =>
                title.kind === 'season'
                  ? [
                      [
                        `${ORIGIN}/detail/0DETAIL${title.n}`,
                        () =>
                          title.detail === 'ok'
                            ? Response.json(
                                detail(
                                  title.episodes.map((e) => 10 * title.n + e),
                                ),
                              )
                            : Response.json({}, { status: title.detail }),
                      ],
                    ]
                  : [],
            ),
          ]);
          const read = await (await open()).readPage(0, { hasTime: always });
          const played =
            titles.filter((title) => title.kind === 'movie').length +
            titles
              .flatMap((title) =>
                title.kind === 'season' ? title.episodes : [],
              )
              .filter((e) => e > 0).length;
          const garbage = titles.some((title) => title.kind === 'garbage');
          if (played === 0 && garbage) {
            expect(read).toEqual({ ok: false, reason: 'changed' });
            return;
          }
          expect(read.ok && 'page' in read).toBe(true);
          if (!read.ok || !('page' in read)) {
            return;
          }
          // Never the end on its own: trailers and films alone included
          expect(read.page.more).toBe(true);
          expect(read.page.entries).toHaveLength(played);
          const times = read.page.entries.map(({ watchedAt }) => watchedAt);
          expect(times).toEqual([...times].sort((a, b) => b - a));
        },
      ),
    );
  });
});
