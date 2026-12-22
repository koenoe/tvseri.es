import type { AppProfileOverview } from '@tvseri.es/schemas';
import { NextRequest } from 'next/server';
import { beforeEach, expect, it, vi } from 'vitest';

import { PEOPLE } from '../../../../../../../e2e/stub-api/fixtures/user-profile/people.ts';
import {
  stubApiFetch,
  stubToken,
} from '../../../../../../../e2e/stub-api/inProcess.ts';

/*
 * A new member is offered the same series, worded the same, on the website
 * and in the app: a limit, an order or a word changed for one client alone
 * fails here.
 */

const nina = PEOPLE.nina.user;

vi.mock('@/auth/client', () => ({
  getAuthClient: () => ({
    verify: () =>
      Promise.resolve({
        aud: 'ios',
        subject: { properties: { id: nina.id, role: 'user' }, type: 'user' },
      }),
  }),
}));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('@/app/api/app/u/[username]/overview/route');
const { loadPicks } = await import('./overview/up-next/loadUpNext');
const { loadStartDeck } = await import('./sidebar/start/loadStart');

const CIRCLE = [100_088, 1396, 136_315, 70_523, 1438, 87_108].map(
  (id, index) => ({
    kind: index === 1 ? 'favourite' : 'finished',
    people: Array.from({ length: index + 1 }, (_, n) => ({
      id: `u${n}`,
      username: `u${n}`,
    })),
    show: { id, posterImage: '/p.jpg', slug: `s${id}`, title: `Series ${id}` },
  }),
);

beforeEach(() => {
  vi.stubEnv('API_URL', 'https://api.test');
  vi.stubEnv('API_KEY', 'stub');
  // the stub API's today (e2e/stub-api/README.md)
  vi.useFakeTimers({ now: Date.UTC(2026, 10, 12, 12), toFake: ['Date'] });
});

it.each([
  ['Popular this week', []],
  ['their circle', CIRCLE],
])('offers what the app does from %s', async (_, picks) => {
  const stub = await stubApiFetch();
  vi.stubGlobal('fetch', (input: string | URL, init?: RequestInit) =>
    new URL(String(input)).pathname === '/me/circle'
      ? Promise.resolve(Response.json({ followingCount: picks.length, picks }))
      : stub(input, init),
  );
  const accessToken = stubToken(nina.id);
  const res = await GET(
    new NextRequest('https://www.tvseri.es/api/app/u/nina/overview', {
      headers: {
        authorization: `Bearer ${accessToken}`,
        'x-client-platform': 'ios',
        'x-client-version': '1',
        'x-vercel-ip-country': 'GB',
      },
    }),
    { params: Promise.resolve({ username: 'nina' }) },
  );
  const { owner } = (await res.json()) as AppProfileOverview;
  const profile = {
    accessToken,
    region: 'GB',
    user: { ...nina, watchProviders: nina.watchProviders ?? [] },
    viewer: 'owner',
    viewerId: nina.id,
  } as const;

  const web = (await loadPicks(profile)) ?? [];
  expect(web.length).toBeGreaterThan(0);
  expect(
    owner?.upNext?.borrowedPicks.map((pick) => [
      pick.seriesId,
      pick.code,
      pick.episodeTitle,
      pick.facts,
    ]),
  ).toEqual(
    web.map((pick) => [
      pick.seriesId,
      pick.code,
      pick.episodeTitle,
      pick.facts.map((fact) => fact.text),
    ]),
  );

  const deck = await loadStartDeck(profile);
  expect(deck.cards.length).toBeGreaterThan(0);
  expect(owner?.pickOne.source).toBe(deck.source);
  expect(
    owner?.pickOne.cards.map((card) => [card.seriesId, card.metaLine]),
  ).toEqual(
    deck.cards.map((card) => [
      card.id,
      [card.seasons, card.status].filter(Boolean).join(' · '),
    ]),
  );
});
