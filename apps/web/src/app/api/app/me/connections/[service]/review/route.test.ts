import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  answerApiReads,
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../../_lib/testing/appCall';
import { expectContract } from '../../../../_lib/testing/contract';
import { REVIEW_PAGE } from '../../../../_lib/testing/reviewEntries';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

const { GET } = await import('./route');

const PATH = '/me/connections/netflix/unresolved';

const page = (service: string, query = '') =>
  GET(
    appRequest(`/me/connections/${service}/review${query}`),
    paramsOf({ service }),
  );

/** The API's page, every read's query kept */
const answerPage = (
  answer: Response = Response.json({ items: REVIEW_PAGE, nextCursor: '8106' }),
) => {
  const asked: string[] = [];
  answerApiReads([PATH], ({ query }) => {
    asked.push(query.toString());
    return answer.clone();
  });
  return asked;
};

type Group = Readonly<{
  id: string;
  items: ReadonlyArray<
    Readonly<{
      ask: { kind: string };
      entries: ReadonlyArray<{ key: string }>;
      key: string;
      title: string;
    }>
  >;
}>;

describe('GET /api/app/me/connections/:service/review', () => {
  it('words the page after the cursor in the card’s three groups, a title’s entries one item', async () => {
    const asked = answerPage();
    const res = await page('netflix', '?cursor=8100');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(asked).toEqual(['cursor=8100']);
    expect(body.nextCursor).toBe('8106');
    const items = body.groups.map(({ id, items }: Group) => [
      id,
      items.map(({ ask, entries, key, title }) => [
        key,
        ask.kind,
        title,
        entries.map((entry) => entry.key),
      ]),
    ]);
    expect(items).toEqual([
      ['ambiguous', [['amb:top boy', 'series', 'Top Boy', ['8101', '8103']]]],
      [
        'not-found',
        [
          // two entries of one title: named by the title as written
          [
            'sn:kingdom of dreams',
            'search',
            'Kingdom of Dreams',
            ['8102', '8106'],
          ],
          ['en:8104', 'episode', 'Wednesday: Season 2: Part 1 Recap', ['8104']],
        ],
      ],
      ['looks-watched', [['lw:8105', 'mark', 'Severance · S02E02', ['8105']]]],
    ]);
    const [ambiguous] = body.groups[0].items;
    expect(ambiguous.ask).toEqual({
      candidates: [
        { id: 7, label: '2019 · Netflix', toast: 'Top Boy (2019)' },
        { id: 8, label: '2011 · Channel 4', toast: 'Top Boy (2011)' },
      ],
      kind: 'series',
      prompt: 'Which one?',
    });
    expect(body.groups[1].items[1].ask).toEqual({
      episodes: [
        {
          episodeNumber: 1,
          label: 'E01 · Pilot',
          seasonNumber: 2,
          toast: 'Wednesday S02E01',
        },
      ],
      kind: 'episode',
      prompt: 'Wednesday (2022) · Season 2: which episode was it?',
      seriesId: 119051,
    });
    expect(body.groups[2]).toMatchObject({
      name: 'Looks watched',
      skipAll: {
        label: 'Skip all in Looks watched',
        question:
          'Skip every entry in Looks watched, the ones not shown yet too? They won’t come back.',
      },
    });
    expect(body.groups[2].items[0].ask).toEqual({
      kind: 'mark',
      markLabel: 'Mark watched: Severance · S02E02',
      pick: { episodeNumber: 2, seasonNumber: 2, seriesId: 95396 },
      skipLabel: 'Skip: Severance · S02E02',
      toast: 'Severance S02E02',
    });
    await expectContract('connection-review', 'page', body);
  });

  it('reads the first page again without a cursor', async () => {
    const asked = answerPage(Response.json({ items: [], nextCursor: null }));
    const body = await (await page('netflix')).json();
    expect(asked).toEqual(['']);
    expect(body.nextCursor).toBeNull();
    expect(body.groups.map(({ items }: Group) => items.length)).toEqual([
      0, 0, 0,
    ]);
    await expectContract('connection-review', 'empty', body);
  });

  it('refuses a cursor that isn’t a key, without calling the API', async () => {
    const asked = answerPage();
    expect((await page('netflix', '?cursor=a%23b')).status).toBe(400);
    expect((await page('netflix', '?cursor=')).status).toBe(400);
    expect((await page('hulu')).status).toBe(404);
    expect(asked).toEqual([]);
  });

  it('is a failed read when the page can’t be read, and passes AccountGone through', async () => {
    answerPage(Response.json({ message: 'down' }, { status: 503 }));
    expect((await page('netflix')).status).toBe(502);
    answerPage(Response.json({ message: 'AccountGone' }, { status: 401 }));
    const res = await page('netflix');
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'AccountGone' });
  });
});
