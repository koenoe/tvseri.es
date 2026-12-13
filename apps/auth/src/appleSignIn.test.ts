import { randomUUID } from 'node:crypto';
import { APPLE_REFUSED_DESCRIPTION } from '@tvseri.es/constants';
import { APPLE_ISSUER } from '@tvseri.es/utils/apple';
import { createLocalJWKSet } from 'jose';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { hashNonce } from './lib/apple/identity';
import { browser, ORIGIN } from './testing/browser';
import { fakeGoogleKey } from './testing/fakeGoogle';
import { startFakeOidc } from './testing/fakeOidc';
import {
  authorizeUrl,
  createTestApp,
  TEST_SERVICES_ID,
} from './testing/testApp';

/**
 * Sign in with Apple on every client: the start page every client gets,
 * the website's flow (Apple's form post back to the issuer) and the iOS
 * app's own button (its identity token traded on `/token`).
 */

const BUNDLE_ID = 'es.tvseri.app';

const CLIENTS = [
  ['the website', 'website', '/api/auth/callback'],
  ['the dashboard', 'dashboard', '/'],
  ['the iOS app', 'ios', '/sign-in/ios'],
] as const;

const authorizeFor = (clientID: string, path: string) =>
  authorizeUrl(ORIGIN, {
    client_id: clientID,
    redirect_uri: `${ORIGIN}${path}`,
  });

let apple: Awaited<ReturnType<typeof startFakeOidc>>;
// Apple's tokens name Apple, whichever server hands out the keys
const key = fakeGoogleKey(APPLE_ISSUER);

beforeEach(async () => {
  apple = await startFakeOidc();
  apple.useKeys([key]);
});

afterEach(async () => {
  await apple.close();
});

const setup = () => {
  const test = createTestApp({
    apple: {
      issuer: apple.issuer,
      keys: createLocalJWKSet({ keys: [key.jwk] }),
    },
  });
  return { ...test, b: browser(test.app) };
};

describe('the start page', () => {
  it.each(CLIENTS)(
    'offers %s Apple, Google and email, Apple first',
    async (_, client, path) => {
      const { b } = setup();
      const html = await (await b.get(authorizeFor(client, path))).text();

      const apple = html.indexOf('Continue with Apple');
      const google = html.indexOf('Continue with Google');
      expect(apple).toBeGreaterThan(-1);
      expect(google).toBeGreaterThan(apple);
      expect(html).toContain('href="/apple/authorize"');
      expect(html).toContain('action="/code/authorize"');
    },
  );

  it('leaves Apple out until it is set up, on the page and on /token', async () => {
    const test = createTestApp();
    const b = browser(test.app);
    const html = await (await b.get(authorizeUrl(ORIGIN))).text();
    expect(html).toContain('Continue with Google');
    expect(html).not.toContain('Apple');

    const res = await nativeExchange(test.app, nativeFields());
    expect(res.status).toBe(400);
    expect(await res.json()).toHaveProperty('error');
  });

  it('points at both other ways in when email codes are refused', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const test = createTestApp({
      apple: { issuer: apple.issuer, keys: createLocalJWKSet({ keys: [] }) },
      failFor: () => true,
    });
    const b = browser(test.app);
    await b.get(authorizeUrl(ORIGIN));
    const html = await (
      await b.post('/code/authorize', {
        action: 'request',
        email: 'ana@example.com',
        verify_email: '',
      })
    ).text();

    expect(html).toContain(
      'Continue with Apple or Google to sign in now, or try email again later.',
    );
  });
});

/** The website's sign-in up to Apple's form post, which `post` makes */
async function toApple(b: ReturnType<typeof browser>) {
  await b.get(authorizeUrl(ORIGIN));
  const res = await b.get('/apple/authorize');
  const location = new URL(res.headers.get('location') ?? '');
  return { location, nonce: location.searchParams.get('nonce') ?? '' };
}

const appleIdToken = (claims: Readonly<Record<string, unknown>>) =>
  key.idToken({
    aud: TEST_SERVICES_ID,
    email: 'ana@example.com',
    email_verified: 'true',
    ...claims,
  });

describe('the website’s Apple sign-in', () => {
  it('asks Apple for the code and the identity token, posted back with the name and email', async () => {
    const { b } = setup();
    const { location } = await toApple(b);

    expect(`${location.origin}${location.pathname}`).toBe(
      `${apple.issuer}/authorize`,
    );
    expect(Object.fromEntries(location.searchParams)).toMatchObject({
      client_id: TEST_SERVICES_ID,
      redirect_uri: `${ORIGIN}/apple/callback`,
      response_mode: 'form_post',
      response_type: 'code id_token',
      scope: 'openid name email',
    });
  });

  it('signs in, makes the account with the name Apple shared, and keeps the token to revoke', async () => {
    const { appleTokens, b, users } = setup();
    const { nonce } = await toApple(b);
    const sub = randomUUID();

    const res = await b.post('/apple/callback', {
      code: `code:${sub}`,
      id_token: appleIdToken({ nonce, sub }),
      user: JSON.stringify({
        email: 'ana@example.com',
        name: { firstName: 'Ana', lastName: 'Ölander' },
      }),
    });

    expect(res.status).toBe(302);
    const next = new URL(res.headers.get('location') ?? '');
    expect(next.pathname).toBe('/api/auth/callback');
    expect(next.searchParams.get('code')).toBeTruthy();
    const user = users.get('ana@example.com');
    expect(user?.name).toBe('Ana Ölander');
    expect(appleTokens).toEqual([
      {
        clientId: TEST_SERVICES_ID,
        refreshToken: `apple-refresh:${sub}`,
        sub,
        userId: user?.id,
      },
    ]);
  });

  it('sends a cancel at Apple back to the client', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { b } = setup();
    await toApple(b);

    const res = await b.post('/apple/callback', {
      error: 'user_cancelled_authorize',
    });

    const next = new URL(res.headers.get('location') ?? '');
    expect(next.pathname).toBe('/api/auth/callback');
    expect(next.searchParams.get('error')).toBe('user_cancelled_authorize');
  });

  it.each([
    ['Apple refuses the code', { code: 'refused' }, {}],
    ['the code is another person’s', { code: 'code:someone-else' }, {}],
    [
      'the code comes only in a forged header',
      {},
      {
        'x-tvs-apple-form': Buffer.from(
          JSON.stringify({ code: 'code:forged' }),
        ).toString('base64url'),
      },
    ],
  ])(
    'refuses the sign-in when %s, keeping nothing',
    async (_, form, headers) => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const { appleTokens, b, users } = setup();
      const { nonce } = await toApple(b);

      const res = await b.post(
        '/apple/callback',
        { ...form, id_token: appleIdToken({ nonce, sub: 'forged' }) },
        headers,
      );

      const next = new URL(res.headers.get('location') ?? '');
      expect(next.searchParams.get('error')).toBe('access_denied');
      expect(next.searchParams.get('error_description')).toBe(
        APPLE_REFUSED_DESCRIPTION,
      );
      expect(users.size).toBe(0);
      expect(appleTokens).toHaveLength(0);
    },
  );
});

type App = ReturnType<typeof createTestApp>['app'];

const NONCE = 'raw-nonce-from-the-app';

const nativeFields = (
  overrides: Readonly<Record<string, string>> = {},
  claims: Readonly<Record<string, unknown>> = {},
) => {
  const sub = String(claims.sub ?? 'native-sub');
  return {
    client_id: 'ios',
    client_secret: key.idToken({
      aud: BUNDLE_ID,
      email: 'x7k2p9@privaterelay.appleid.com',
      email_verified: true,
      is_private_email: 'true',
      nonce: hashNonce(NONCE),
      sub,
      ...claims,
    }),
    code: `code:${sub}`,
    grant_type: 'client_credentials',
    nonce: NONCE,
    provider: 'apple_native',
    ...overrides,
  };
};

const nativeExchange = (app: App, fields: Readonly<Record<string, string>>) =>
  app.request(`${ORIGIN}/token`, {
    body: new URLSearchParams(fields),
    method: 'POST',
  });

describe('the iOS app’s own Apple button', () => {
  it('answers OpenAuth’s tokens for the app, shaped like the code exchange, and they refresh', async () => {
    const { app, appleClaims, appleTokens, users } = setup();

    const res = await nativeExchange(app, nativeFields({ name: 'Ana Apple' }));

    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const answer = await res.json();
    expect(answer).toEqual({
      access_token: expect.any(String),
      expires_in: 600,
      refresh_token: expect.any(String),
    });
    const user = users.get('x7k2p9@privaterelay.appleid.com');
    expect(user?.name).toBe('Ana Apple');
    expect(appleClaims.get('native-sub')).toBe(user?.id);
    expect(appleTokens.map(({ clientId }) => clientId)).toEqual([BUNDLE_ID]);

    const refreshed = await app.request(`${ORIGIN}/token`, {
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: answer.refresh_token,
      }),
      method: 'POST',
    });
    expect(refreshed.status).toBe(200);
  });

  it('returns the same Apple ID to its account', async () => {
    const { app, users } = setup();
    await nativeExchange(app, nativeFields());
    const again = await nativeExchange(
      app,
      nativeFields({}, { email: undefined, email_verified: undefined }),
    );

    expect(again.status).toBe(200);
    expect(users.size).toBe(1);
  });

  it.each([
    ['another app’s audience', {}, { aud: 'es.tvseri.other' }],
    ['the website’s audience', {}, { aud: TEST_SERVICES_ID }],
    ['another issuer', {}, { iss: 'https://evil.example' }],
    ['another nonce', { nonce: 'not-the-nonce' }, {}],
    ['no nonce', { nonce: '' }, {}],
    ['an expired token', {}, { exp: Math.floor(Date.now() / 1000) - 60 }],
    ['a code Apple refuses', { code: 'refused' }, {}],
    ['another person’s code', { code: 'code:someone-else' }, {}],
  ])(
    'refuses %s as invalid_grant, keeping nothing',
    async (_, overrides, claims) => {
      const { app, appleTokens, users } = setup();

      const res = await nativeExchange(app, nativeFields(overrides, claims));

      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe('invalid_grant');
      expect(users.size).toBe(0);
      expect(appleTokens).toHaveLength(0);
    },
  );

  it('refuses a token signed by a key that isn’t Apple’s', async () => {
    const { app } = setup();
    const stranger = fakeGoogleKey(APPLE_ISSUER, 'stranger');
    const res = await nativeExchange(
      app,
      nativeFields({
        client_secret: stranger.idToken({
          aud: BUNDLE_ID,
          nonce: hashNonce(NONCE),
          sub: 'native-sub',
        }),
      }),
    );

    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('invalid_grant');
  });

  it('is the native apps’ only: a website client is invalid_client', async () => {
    const { app } = setup();
    const res = await nativeExchange(
      app,
      nativeFields({ client_id: 'website' }),
    );

    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('invalid_client');
  });

  it('says to try again (503) when Apple can’t be reached', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { app } = setup();
    const res = await nativeExchange(app, nativeFields({ code: 'down' }));

    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe('temporarily_unavailable');
  });
});
