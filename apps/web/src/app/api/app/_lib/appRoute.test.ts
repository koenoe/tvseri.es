import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';

import { expectContract } from './testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));

const config = vi.hoisted(() => ({
  builds: { ios: { minimum: 40, recommended: 42 } },
}));
vi.mock('./appConfig', () => ({ readAppConfig: async () => config }));

const { AppNotFound, appRoute, publicAppRoute } = await import('./appRoute');

const CONTEXT = { params: Promise.resolve({}) };

const request = (headers: Record<string, string> = {}) =>
  new NextRequest('https://www.tvseri.es/api/app/thing', {
    headers: {
      authorization: 'Bearer access-1',
      'x-client-platform': 'ios',
      'x-client-version': '42',
      ...headers,
    },
  });

const verified = (aud: string) => ({
  aud,
  subject: { properties: { id: 'user-1', role: 'user' }, type: 'user' },
});

const handler = vi.fn();
const route = appRoute(handler);

beforeEach(() => {
  authClient.verify.mockReset();
  authClient.verify.mockResolvedValue(verified('ios'));
  handler.mockReset();
  handler.mockResolvedValue({ hello: 'world' });
});

describe('appRoute', () => {
  it('hands the handler the Bearer’s viewer and answers its data, private and revalidated', async () => {
    const res = await route(request(), CONTEXT);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ hello: 'world' });
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    expect(res.headers.get('etag')).toMatch(/^W\/"[\w-]+"$/);
    expect(res.headers.get('x-app-upgrade')).toBeNull();
    expect(authClient.verify).toHaveBeenCalledWith(
      expect.anything(),
      'access-1',
    );
    const [viewer, req, context] = handler.mock.calls[0] ?? [];
    expect(viewer).toMatchObject({ accessToken: 'access-1', id: 'user-1' });
    expect(req).toBeInstanceOf(NextRequest);
    expect(context).toBe(CONTEXT);
  });

  it('is 401 without a Bearer, asking for one, before checking anything', async () => {
    const res = await route(request({ authorization: '' }), CONTEXT);
    expect(res.status).toBe(401);
    expect(res.headers.get('www-authenticate')).toBe(
      'Bearer realm="tvseri.es"',
    );
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('etag')).toBeNull();
    expect(authClient.verify).not.toHaveBeenCalled();
    expect(handler).not.toHaveBeenCalled();
    await expectContract('error', 'unauthorized', await res.json());
  });

  it.each([
    ['a cookie-style scheme', 'Basic access-1'],
    ['an empty Bearer', 'Bearer '],
  ])('is 401 with %s', async (_, authorization) => {
    const res = await route(request({ authorization }), CONTEXT);
    expect(res.status).toBe(401);
    expect(authClient.verify).not.toHaveBeenCalled();
  });

  it('is 401 invalid_token for a token that doesn’t verify (expired, forged)', async () => {
    authClient.verify.mockResolvedValue({ err: new Error('expired') });
    const res = await route(request(), CONTEXT);
    expect(res.status).toBe(401);
    expect(res.headers.get('www-authenticate')).toBe(
      'Bearer realm="tvseri.es", error="invalid_token"',
    );
    expect(await res.json()).toEqual({ error: 'Unauthorized' });
    expect(handler).not.toHaveBeenCalled();
  });

  it.each(['website', 'dashboard'])(
    'is 401 for a token another client (%s) was given',
    async (aud) => {
      authClient.verify.mockResolvedValue(verified(aud));
      const res = await route(request(), CONTEXT);
      expect(res.status).toBe(401);
      expect(res.headers.get('www-authenticate')).toContain('invalid_token');
      expect(handler).not.toHaveBeenCalled();
    },
  );

  it('passes the API’s AccountGone through: the app signs out', async () => {
    handler.mockRejectedValue(new ApiError(401, 'AccountGone'));
    const res = await route(request(), CONTEXT);
    expect(res.status).toBe(401);
    expect(res.headers.get('www-authenticate')).toContain('invalid_token');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    await expectContract('error', 'account-gone', await res.json());
  });

  it('is 502 Failed when a read fails, with nothing kept', async () => {
    handler.mockRejectedValue(new ApiError(503));
    const res = await route(request(), CONTEXT);
    expect(res.status).toBe(502);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('etag')).toBeNull();
    await expectContract('error', 'failed', await res.json());
  });

  it('is 404 NotFound when the handler finds nothing there, with nothing kept', async () => {
    handler.mockRejectedValue(new AppNotFound());
    const res = await route(request(), CONTEXT);
    expect(res.status).toBe(404);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('etag')).toBeNull();
    await expectContract('error', 'not-found', await res.json());
  });

  it('is 503 with Retry-After when the auth server’s keys can’t be reached: the session stays', async () => {
    authClient.verify.mockRejectedValue(new TypeError('fetch failed'));
    const res = await route(request(), CONTEXT);
    expect(res.status).toBe(503);
    expect(res.headers.get('retry-after')).toBe('5');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(handler).not.toHaveBeenCalled();
    await expectContract('error', 'unavailable', await res.json());
  });

  it('is 426 for a build under the minimum, before the token is checked', async () => {
    const res = await route(request({ 'x-client-version': '39' }), CONTEXT);
    expect(res.status).toBe(426);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(authClient.verify).not.toHaveBeenCalled();
    expect(handler).not.toHaveBeenCalled();
    await expectContract('error', 'upgrade-required', await res.json());
  });

  it.each([
    ['no build', { 'x-client-version': '' }],
    ['a build that isn’t a number', { 'x-client-version': '41a' }],
    ['a version string', { 'x-client-version': '1.2' }],
    ['no platform', { 'x-client-platform': '' }],
    ['a platform the config doesn’t know', { 'x-client-platform': 'web' }],
  ])('is 426 for %s: a client the config can’t place', async (_, headers) => {
    const res = await route(request(headers), CONTEXT);
    expect(res.status).toBe(426);
    expect(authClient.verify).not.toHaveBeenCalled();
  });

  it('nudges a build under the recommended one, and answers it', async () => {
    const res = await route(request({ 'x-client-version': '40' }), CONTEXT);
    expect(res.status).toBe(200);
    expect(res.headers.get('x-app-upgrade')).toBe('recommended');
  });

  describe('revalidation', () => {
    const etagOf = async () =>
      (await route(request(), CONTEXT)).headers.get('etag') ?? '';

    it('answers 304 without a body when the app holds the same answer', async () => {
      const etag = await etagOf();
      const res = await route(
        request({ 'if-none-match': etag, 'x-client-version': '41' }),
        CONTEXT,
      );
      expect(res.status).toBe(304);
      expect(await res.text()).toBe('');
      expect(res.headers.get('etag')).toBe(etag);
      expect(res.headers.get('cache-control')).toBe('private, no-cache');
      expect(res.headers.get('x-app-upgrade')).toBe('recommended');
    });

    it('matches weakly, in a list, and the strong form too', async () => {
      const etag = await etagOf();
      const strong = etag.replace(/^W\//, '');
      for (const ifNoneMatch of [
        `W/"other", ${etag}`,
        strong,
        `"other",${strong}`,
        '*',
      ]) {
        const res = await route(
          request({ 'if-none-match': ifNoneMatch }),
          CONTEXT,
        );
        expect(res.status).toBe(304);
      }
    });

    it('answers in full when the answer changed', async () => {
      const etag = await etagOf();
      handler.mockResolvedValue({ hello: 'again' });
      const res = await route(request({ 'if-none-match': etag }), CONTEXT);
      expect(res.status).toBe(200);
      expect(res.headers.get('etag')).not.toBe(etag);
      expect(await res.json()).toEqual({ hello: 'again' });
    });

    it('gives equal answers equal tags', async () => {
      expect(await etagOf()).toBe(await etagOf());
    });

    it('never tags or keeps a write’s answer', async () => {
      const etag = await etagOf();
      const write = new NextRequest('https://www.tvseri.es/api/app/thing', {
        headers: request({ 'if-none-match': etag }).headers,
        method: 'POST',
      });
      const res = await route(write, CONTEXT);
      expect(res.status).toBe(200);
      expect(res.headers.get('etag')).toBeNull();
      expect(res.headers.get('cache-control')).toBe('private, no-store');
      expect(await res.json()).toEqual({ hello: 'world' });
    });

    it('never answers 304 to a token that doesn’t verify', async () => {
      const etag = await etagOf();
      authClient.verify.mockResolvedValue({ err: new Error('expired') });
      const res = await route(request({ 'if-none-match': etag }), CONTEXT);
      expect(res.status).toBe(401);
    });
  });
});

describe('publicAppRoute', () => {
  const read = publicAppRoute('short', (req, context) =>
    handler(null, req, context),
  );
  const withoutAuthorization = (headers: Record<string, string> = {}) => {
    const req = request(headers);
    req.headers.delete('authorization');
    return req;
  };

  it('reads with no viewer, and the CDN keeps the answer per build', async () => {
    const res = await read(withoutAuthorization(), CONTEXT);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ hello: 'world' });
    expect(authClient.verify).not.toHaveBeenCalled();
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=86400, stale-while-revalidate=21600',
    );
    expect(res.headers.get('vary')).toBe('x-client-platform, x-client-version');
    expect(res.headers.get('etag')).toMatch(/^W\/"[\w-]+"$/);
  });

  it('checks a token that comes along, but the answer stays the same for everyone', async () => {
    const res = await read(request(), CONTEXT);
    expect(res.status).toBe(200);
    expect(authClient.verify).toHaveBeenCalled();
    expect(handler.mock.calls[0]?.[0]).toBeNull();
    expect(res.headers.get('cache-control')).toContain('public');
  });

  it.each([
    ['a refused token', 'Bearer access-1', () => verified('website')],
    ['a cookie-style scheme', 'Basic access-1', () => verified('ios')],
    ['an empty Bearer', 'Bearer ', () => verified('ios')],
  ])('is 401 for %s, so the app refreshes it', async (_, authorization, as) => {
    authClient.verify.mockResolvedValue(as());
    const res = await read(request({ authorization }), CONTEXT);
    expect(res.status).toBe(401);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(handler).not.toHaveBeenCalled();
  });

  it('still answers 426 to a build under the minimum, signed out', async () => {
    const res = await read(
      withoutAuthorization({ 'x-client-version': '39' }),
      CONTEXT,
    );
    expect(res.status).toBe(426);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
  });

  it('lets the handler’s answer name its own CDN life, the same with a token', async () => {
    const lifeOf = vi.fn((_data: unknown) => 'public, s-maxage=60');
    const named = publicAppRoute(lifeOf, (req, context) =>
      handler(null, req, context),
    );
    const signedOut = await named(withoutAuthorization(), CONTEXT);
    expect(lifeOf).toHaveBeenCalledWith({ hello: 'world' });
    expect(signedOut.headers.get('cache-control')).toBe('public, s-maxage=60');
    const signedIn = await named(request(), CONTEXT);
    expect(signedIn.headers.get('cache-control')).toBe('public, s-maxage=60');
  });

  it('never lets the CDN keep a failed or missing answer', async () => {
    handler.mockRejectedValue(new AppNotFound());
    const res = await read(withoutAuthorization(), CONTEXT);
    expect(res.status).toBe(404);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
  });
});
