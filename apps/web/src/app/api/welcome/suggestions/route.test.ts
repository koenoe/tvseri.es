import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CACHE_HEADERS } from '../../cacheHeaders';

const { loadWelcomeSuggestions } = vi.hoisted(() => ({
  loadWelcomeSuggestions: vi.fn(),
}));
vi.mock('@/lib/welcome/suggestions', () => ({ loadWelcomeSuggestions }));

const { GET } = await import('./route');

const ANSWER = { items: [], nextPage: null, top: null };

const call = (query: string, headers: Record<string, string> = {}) =>
  GET(
    new NextRequest(`https://www.tvseri.es/api/welcome/suggestions?${query}`, {
      headers,
    }),
  );

beforeEach(() => {
  loadWelcomeSuggestions
    .mockReset()
    .mockResolvedValue({ answer: ANSWER, degraded: false });
});

describe('GET /api/welcome/suggestions', () => {
  it('answers the public page for the canonical scope, kept by the CDN', async () => {
    const res = await call('list=watching&page=2&region=gb&services=337,8');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(CACHE_HEADERS.short);
    expect(await res.json()).toEqual(ANSWER);
    expect(loadWelcomeSuggestions).toHaveBeenCalledWith({
      list: 'watching',
      page: 2,
      region: 'GB',
      services: [8, 337],
    });
  });

  it('is the same with or without a session: it never reads one', async () => {
    const anonymous = await call('q=the%20bear&region=GB');
    const signedIn = await call('q=the%20bear&region=GB', {
      cookie: '__tvseries_session=abc',
    });
    expect(await signedIn.text()).toBe(await anonymous.text());
    expect(signedIn.headers.get('cache-control')).toBe(CACHE_HEADERS.short);
    expect(loadWelcomeSuggestions).toHaveBeenLastCalledWith({
      q: 'the bear',
      region: 'GB',
    });
  });

  it('keeps an answer built over a failed read only for the outage life', async () => {
    loadWelcomeSuggestions.mockResolvedValue({
      answer: ANSWER,
      degraded: true,
    });
    const res = await call('list=trending&region=GB');
    expect(res.headers.get('cache-control')).toBe(CACHE_HEADERS.unavailable);
  });

  it('a failed search is a 502 nobody keeps', async () => {
    loadWelcomeSuggestions.mockRejectedValue(new Error('down'));
    const res = await call('q=bear&region=GB');
    expect(res.status).toBe(502);
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it.each([
    'list=watching',
    'list=watching&region=GB&services=x',
    'q=&region=GB',
  ])('refuses %s', async (query) => {
    expect((await call(query)).status).toBe(400);
    expect(loadWelcomeSuggestions).not.toHaveBeenCalled();
  });
});
