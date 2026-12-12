import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  failApiReads,
  useStubApi,
  verifyStubToken,
} from '../../_lib/testing/appCall';
import { expectContract } from '../../_lib/testing/contract';

const { TRENDING } = await import(
  '../../../../../../e2e/fixtures/home/core.ts'
);

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

/** Home's signed-in member: every state on the Spotlight (`fixtures/series-states.ts`) */
const MEMBER = 'stub-user-nina';

const idOf = (title: string) =>
  TRENDING.find((show) => show.title === title)?.id ?? 0;

const statesOf = (ids: string, viewer: string | null = MEMBER) =>
  GET(appRequest(`/me/series-states?ids=${ids}`, { viewer }), undefined);

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('GET /api/app/me/series-states', () => {
  it('answers each series’ control as the web draws it: the pair, or one button in its words', async () => {
    const ids = [
      'Task',
      'The White Lotus',
      'The Pitt',
      'MobLand',
      'Dept. Q',
      'Pluribus',
    ].map(idOf);
    const res = await statesOf(ids.join(','));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    const body = await res.json();
    expect(
      body.states.map(({ seriesId }: { seriesId: number }) => seriesId),
    ).toEqual(ids);
    expect(
      body.states.map(({ face, kind, next }: Record<string, unknown>) => [
        kind,
        face,
        next,
      ]),
    ).toEqual([
      // in progress: the next episode and the season's count
      [
        'watching',
        { fact: '3 of 7', label: 'Continue S01E04' },
        { episode: 4, season: 1 },
      ],
      // in progress without the show's facts: Continue opens the series
      ['watching', { fact: null, label: 'Continue' }, null],
      // caught up on a running series: never "Finished"
      ['up-to-date', { fact: 'Thu Nov 19', label: 'Up to date' }, null],
      ['finished', { fact: null, label: 'Finished' }, null],
      ['watchlist', { fact: null, label: 'On watchlist' }, null],
      ['new', null, null],
    ]);
    await expectContract('series-states', 'member', body);
  });

  it('is a failed read, never "new to you", when the states can’t be read', async () => {
    failApiReads('/me/series-states');
    const res = await statesOf(String(idOf('Task')));
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });

  it('refuses ids it can’t read', async () => {
    for (const ids of [
      '',
      'abc',
      '0',
      Array.from({ length: 61 }, (_, i) => i + 1).join(','),
    ]) {
      expect((await statesOf(ids)).status, ids).toBe(400);
    }
  });

  it('requires a signed-in viewer', async () => {
    expect((await statesOf('1', null)).status).toBe(401);
  });
});
