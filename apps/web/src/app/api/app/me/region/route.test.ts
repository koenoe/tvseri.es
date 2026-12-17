import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  answerApiReads,
  appRequest,
  useStubApi,
  verifyStubToken,
} from '../../_lib/testing/appCall';
import { expectContract } from '../../_lib/testing/contract';

// after `appCall`: the fixtures' image URLs are fixed when first evaluated
const [{ settingsOf }, { VIEWERS }] = await Promise.all([
  import('../../../../../../e2e/stub-api/fixtures/settings/store.ts'),
  import('../../../../../../e2e/stub-api/fixtures/show/store.ts'),
]);

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { PUT } = await import('./route');

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

const choose = (body: string) =>
  PUT(
    appRequest('/me/region', { body, method: 'PUT', viewer: VIEWERS.rae.id }),
    undefined,
  );

const rae = () => {
  const state = settingsOf(VIEWERS.rae.id);
  if (!state) {
    throw new Error('rae has no settings state');
  }
  return state;
};

const writesToMe = () =>
  vi
    .mocked(fetch)
    .mock.calls.filter(
      ([url, init]) =>
        new URL(String(url)).pathname === '/me' && init?.method === 'PUT',
    );

describe('PUT /api/app/me/region', () => {
  it('saves the country as the web does and answers Streaming services for it', async () => {
    const state = rae();
    const before = state.user;
    try {
      const res = await choose(JSON.stringify({ region: 'NL' }));
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe('private, no-store');
      expect(JSON.parse(String(writesToMe()[0]?.[1]?.body))).toEqual({
        country: 'NL',
      });
      const body = await res.json();
      expect(body.region).toEqual({
        chosen: true,
        code: 'NL',
        inSentence: 'the Netherlands',
        line: 'Chosen by you · decides which services and release dates you see',
        name: 'Netherlands',
      });
      // the region's own list; the member's services stay as they were
      expect(body.providers.map((p: { name: string }) => p.name)).toEqual([
        'Netflix',
        'Apple TV+',
        'Prime Video',
        'Disney+',
        'Paramount+',
      ]);
      expect(body.selected).toHaveLength(6);
      await expectContract('settings-services', 'region-changed', body);
    } finally {
      state.user = before;
    }
  });

  it('says the region was detected when the phone is in the country chosen', async () => {
    const state = rae();
    const before = state.user;
    try {
      const res = await PUT(
        appRequest('/me/region?region=NL', {
          body: JSON.stringify({ region: 'NL' }),
          method: 'PUT',
          viewer: VIEWERS.rae.id,
        }),
        undefined,
      );
      const { region } = await res.json();
      expect(region.line).toBe(
        'Detected from your location · decides which services and release dates you see',
      );
    } finally {
      state.user = before;
    }
  });

  it.each([
    ['a code that is no country code', '{"region":"Netherlands"}'],
    ['lower case', '{"region":"nl"}'],
    ['no region', '{}'],
    ['a body that is no JSON', '{'],
  ])('refuses %s with InvalidRequest and saves nothing', async (_, body) => {
    const res = await choose(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'InvalidRequest' });
    expect(writesToMe()).toEqual([]);
  });

  it('is Failed, nothing saved, when the API refuses the write', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation((input, init) =>
      new URL(String(input)).pathname === '/me' && init?.method === 'PUT'
        ? Promise.resolve(Response.json({}, { status: 503 }))
        : (stub?.(input, init) ?? Promise.reject(new Error('no stub'))),
    );
    const res = await choose(JSON.stringify({ region: 'NL' }));
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });

  // It answered every refused write 502 or Unauthorized, so a deleted
  // account stayed signed in
  it('passes AccountGone through as the sign-out', async () => {
    answerApiReads(['/me'], () =>
      Response.json({ message: 'AccountGone' }, { status: 401 }),
    );
    const res = await choose(JSON.stringify({ region: 'NL' }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'AccountGone' });
  });
});
