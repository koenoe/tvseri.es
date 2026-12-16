import { Storage } from '@openauthjs/openauth/storage/storage';
import { AUTH_EDGE_KEY_HEADER } from '@tvseri.es/constants';
import { createTestAuthenticator } from '@tvseri.es/utils/passkeyAuthenticator';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  PASSKEY,
  PASSKEY_NATIVE,
  PasskeyNativeProvider,
  PasskeyProvider,
} from './lib/passkeys/provider';
import {
  checkPasskeyAssertion,
  createPasskeySignIn,
  PASSKEY_SOURCE_TRIES,
} from './lib/passkeys/signIn';
import { browser, ORIGIN } from './testing/browser';
import { authorizeUrl, createTestApp, TEST_EDGE_KEY } from './testing/testApp';

/**
 * Passkey sign-in: the sign-in pages' (OpenAuth's `success`, the code to
 * the client) and the iOS app's (OpenAuth's token path, tokens as JSON).
 * The test app's relying party is `localhost`; its pages are on
 * http://localhost and the app's origin is https://localhost.
 */

const APP_ORIGIN = 'https://localhost';

type RequestOptions = Readonly<{
  allowCredentials?: unknown[];
  challenge: string;
  rpId?: string;
  userVerification?: string;
}>;

const setup = () => {
  const test = createTestApp();
  test.users.set('ana@example.com', {
    createdAt: '2026-12-01T00:00:00.000Z',
    id: 'user-1',
  });
  const passkey = createTestAuthenticator();
  // Settings made it: its user handle is the account id
  passkey.register(
    {
      challenge: 'x',
      rp: { id: 'localhost' },
      user: { id: Buffer.from('user-1').toString('base64url') },
    },
    { origin: 'https://www.localhost' },
  );
  test.addPasskey('user-1', passkey);
  return { ...test, b: browser(test.app), passkey };
};

const postJson = (
  b: ReturnType<typeof browser>,
  app: ReturnType<typeof createTestApp>['app'],
  path: string,
  body: unknown,
  headers: Readonly<Record<string, string>> = {},
) =>
  app.request(`${ORIGIN}${path}`, {
    body: JSON.stringify(body),
    headers: {
      ...headers,
      'content-type': 'application/json',
      cookie: [...b.jar].map(([k, v]) => `${k}=${v}`).join('; '),
      origin: ORIGIN,
      'x-tvs-js': '1',
    },
    method: 'POST',
  });

const optionsFor = async (
  app: ReturnType<typeof createTestApp>['app'],
): Promise<RequestOptions> => {
  const res = await app.request(`${ORIGIN}/passkey/options`, {
    body: '{}',
    headers: { 'content-type': 'application/json' },
    method: 'POST',
  });
  expect(res.status).toBe(200);
  return res.json();
};

afterEach(() => {
  vi.useRealTimers();
});

describe('the sign-in pages’ passkey', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('asks for any passkey on the stage domain, preferring verification', async () => {
    const { app } = setup();
    const options = await optionsFor(app);
    // No account named: passkeys are discoverable
    expect(options.allowCredentials ?? []).toEqual([]);
    expect(options).toMatchObject({
      rpId: 'localhost',
      userVerification: 'preferred',
    });
    expect(options.challenge).toMatch(/^[\w-]{20,}$/);
  });

  it('signs in and sends the code to the client, as the code page does', async () => {
    const { app, b, passkey, passkeys } = setup();
    await b.get(authorizeUrl(ORIGIN));
    const options = await optionsFor(app);
    const res = await postJson(b, app, '/passkey/verify', {
      ...passkey.assert(options, { origin: ORIGIN }),
    });
    expect(res.status).toBe(200);
    const { next } = (await res.json()) as { next: string };
    const url = new URL(next);
    expect(url.pathname).toBe('/api/auth/callback');
    expect(url.searchParams.get('code')).toBeTruthy();
    expect(passkeys.get(passkey.id)?.passkey).toMatchObject({
      counter: 1,
      lastUsedAt: expect.any(String),
    });
  });

  it('takes an answer once: the same one again is refused', async () => {
    const { app, b, passkey } = setup();
    await b.get(authorizeUrl(ORIGIN));
    const answer = passkey.assert(await optionsFor(app), { origin: ORIGIN });
    expect((await postJson(b, app, '/passkey/verify', answer)).status).toBe(
      200,
    );
    await b.get(authorizeUrl(ORIGIN));
    const again = await postJson(b, app, '/passkey/verify', answer);
    expect(again.status).toBe(400);
    expect(await again.json()).toMatchObject({ error: 'invalid_grant' });
  });

  it('takes a synced passkey’s answer once too: its counter never moves, the challenge is spent', async () => {
    const { addPasskey, app, b } = setup();
    const synced = createTestAuthenticator({ synced: true });
    addPasskey('user-1', synced);
    await b.get(authorizeUrl(ORIGIN));
    const answer = synced.assert(await optionsFor(app), { origin: ORIGIN });
    expect((await postJson(b, app, '/passkey/verify', answer)).status).toBe(
      200,
    );
    await b.get(authorizeUrl(ORIGIN));
    expect((await postJson(b, app, '/passkey/verify', answer)).status).toBe(
      400,
    );
  });

  it('refuses an answer to a challenge it never gave, or one older than five minutes', async () => {
    const { app, b, passkey } = setup();
    await b.get(authorizeUrl(ORIGIN));
    const forged = passkey.assert(
      { challenge: Buffer.from('made-up').toString('base64url') },
      { origin: ORIGIN, rpId: 'localhost' },
    );
    expect((await postJson(b, app, '/passkey/verify', forged)).status).toBe(
      400,
    );

    vi.useFakeTimers({ now: new Date('2026-12-13T10:00:00.000Z') });
    const options = await optionsFor(app);
    vi.setSystemTime(new Date('2026-12-13T10:05:01.000Z'));
    const late = passkey.assert(options, { origin: ORIGIN });
    expect((await postJson(b, app, '/passkey/verify', late)).status).toBe(400);
  });

  it('refuses a passkey used on another site or for another relying party', async () => {
    const { app, b, passkey } = setup();
    await b.get(authorizeUrl(ORIGIN));
    const otherSite = passkey.assert(await optionsFor(app), {
      origin: 'https://localhost.evil.test',
    });
    expect((await postJson(b, app, '/passkey/verify', otherSite)).status).toBe(
      400,
    );
    const otherRp = passkey.assert(await optionsFor(app), {
      origin: ORIGIN,
      rpId: 'evil.test',
    });
    expect((await postJson(b, app, '/passkey/verify', otherRp)).status).toBe(
      400,
    );
  });

  it('refuses a counter that went back: a copied passkey', async () => {
    const { addPasskey, app, b, passkey } = setup();
    // The account saw this passkey at 5 already
    addPasskey('user-1', passkey, { counter: 5 });
    await b.get(authorizeUrl(ORIGIN));
    const res = await postJson(
      b,
      app,
      '/passkey/verify',
      passkey.assert(await optionsFor(app), { origin: ORIGIN }),
    );
    expect(res.status).toBe(400);
  });

  it('signs a synced passkey (counter 0 forever) in every time', async () => {
    const { addPasskey, app, b } = setup();
    const synced = createTestAuthenticator({ synced: true });
    addPasskey('user-1', synced);
    for (let i = 0; i < 2; i++) {
      await b.get(authorizeUrl(ORIGIN));
      const answer = synced.assert(await optionsFor(app), {
        origin: ORIGIN,
        userHandle: Buffer.from('user-1').toString('base64url'),
      });
      expect((await postJson(b, app, '/passkey/verify', answer)).status).toBe(
        200,
      );
    }
  });

  it('accepts a passkey whose provider returned UV=0 (e.g. unlocked 1Password on iOS)', async () => {
    const { addPasskey, app, b } = setup();
    const unverified = createTestAuthenticator({ unverified: true });
    addPasskey('user-1', unverified);
    await b.get(authorizeUrl(ORIGIN));
    const res = await postJson(
      b,
      app,
      '/passkey/verify',
      unverified.assert(await optionsFor(app), { origin: ORIGIN }),
    );
    expect(res.status).toBe(200);
  });

  it('says when the passkey is on no account, so the page can have it forgotten', async () => {
    const { app, b } = setup();
    await b.get(authorizeUrl(ORIGIN));
    const stranger = createTestAuthenticator();
    const res = await postJson(
      b,
      app,
      '/passkey/verify',
      stranger.assert(await optionsFor(app), { origin: ORIGIN }),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      error: 'invalid_grant',
      unknown_passkey: true,
    });
  });

  it('refuses a user handle that isn’t the account’s', async () => {
    const { app, b, passkey } = setup();
    await b.get(authorizeUrl(ORIGIN));
    const res = await postJson(
      b,
      app,
      '/passkey/verify',
      passkey.assert(await optionsFor(app), {
        origin: ORIGIN,
        userHandle: Buffer.from('user-2').toString('base64url'),
      }),
    );
    expect(res.status).toBe(400);
  });

  it('refuses an account that’s gone', async () => {
    const { app, b, passkey, users } = setup();
    users.clear();
    await b.get(authorizeUrl(ORIGIN));
    const res = await postJson(
      b,
      app,
      '/passkey/verify',
      passkey.assert(await optionsFor(app), { origin: ORIGIN }),
    );
    expect(res.status).toBe(400);
  });

  it('gives options without keeping anything: the start page asks on every load', async () => {
    const { app, storage } = setup();
    const kept = async () => {
      const keys: string[] = [];
      for await (const [key] of Storage.scan(storage, [])) {
        keys.push(key.join('/'));
      }
      return keys;
    };
    const before = await kept();
    await optionsFor(app);
    await optionsFor(app);
    expect(await kept()).toEqual(before);
  });

  it('refuses a challenge whose time was stretched', async () => {
    const { app, b, passkey } = setup();
    await b.get(authorizeUrl(ORIGIN));
    const { challenge } = await optionsFor(app);
    const bytes = Buffer.from(challenge, 'base64url');
    // Every byte in turn: whichever carries the expiry, a change shows
    for (const at of [0, 16, 20, bytes.length - 1]) {
      const changed = Buffer.from(bytes);
      changed[at] = (changed[at] ?? 0) ^ 0xff;
      const answer = passkey.assert(
        { challenge: changed.toString('base64url') },
        { origin: ORIGIN, rpId: 'localhost' },
      );
      expect((await postJson(b, app, '/passkey/verify', answer)).status).toBe(
        400,
      );
    }
  });

  it('stops one network’s tries for the hour at the cap; another still signs in', async () => {
    const { app, b, passkey } = setup();
    const from = (address: string) => ({
      'cloudfront-viewer-address': `${address}:443`,
      [AUTH_EDGE_KEY_HEADER]: TEST_EDGE_KEY,
    });
    await b.get(authorizeUrl(ORIGIN));
    const answer = passkey.assert(await optionsFor(app), { origin: ORIGIN });
    const busy = from('198.51.100.10');
    for (let i = 0; i < PASSKEY_SOURCE_TRIES; i++) {
      await postJson(b, app, '/passkey/verify', answer, busy);
    }
    const stopped = await postJson(b, app, '/passkey/verify', answer, busy);
    expect(stopped.status).toBe(503);
    expect(await stopped.json()).toMatchObject({
      error: 'temporarily_unavailable',
    });

    await b.get(authorizeUrl(ORIGIN));
    const fresh = passkey.assert(await optionsFor(app), { origin: ORIGIN });
    const other = await postJson(
      b,
      app,
      '/passkey/verify',
      fresh,
      from('203.0.113.7'),
    );
    expect(other.status).toBe(200);
  });

  it('takes its posts only from the auth pages', async () => {
    const { app } = setup();
    const res = await app.request(`${ORIGIN}/passkey/verify`, {
      body: 'x',
      headers: {
        'content-type': 'text/plain',
        origin: 'https://evil.test',
      },
      method: 'POST',
    });
    expect(res.status).toBe(403);
  });
});

describe('the iOS app’s passkey', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  const exchange = (
    app: ReturnType<typeof createTestApp>['app'],
    answer: ReturnType<ReturnType<typeof createTestAuthenticator>['assert']>,
    clientID = 'ios',
  ) =>
    app.request(`${ORIGIN}/token`, {
      body: new URLSearchParams({
        authenticator_data: answer.response.authenticatorData,
        client_data_json: answer.response.clientDataJSON,
        client_id: clientID,
        client_secret: answer.response.signature,
        credential_id: answer.id,
        grant_type: 'client_credentials',
        provider: 'passkey_native',
        ...(answer.response.userHandle && {
          user_handle: answer.response.userHandle,
        }),
      }),
      method: 'POST',
    });

  it('trades a passkey for the app’s tokens, shaped like the code exchange', async () => {
    const { app, passkey } = setup();
    const res = await exchange(
      app,
      passkey.assert(await optionsFor(app), { origin: APP_ORIGIN }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({
      access_token: expect.any(String),
      expires_in: 600,
      refresh_token: expect.any(String),
    });
  });

  it('refuses a client that isn’t native, a used answer and a bad signature', async () => {
    const { app, passkey } = setup();
    const answer = passkey.assert(await optionsFor(app), {
      origin: APP_ORIGIN,
    });
    const website = await exchange(app, answer, 'website');
    expect(website.status).toBe(400);
    expect(await website.json()).toMatchObject({ error: 'invalid_client' });

    expect((await exchange(app, answer)).status).toBe(200);
    const replay = await exchange(app, answer);
    expect(replay.status).toBe(400);
    expect(await replay.json()).toMatchObject({ error: 'invalid_grant' });

    const fresh = passkey.assert(await optionsFor(app), {
      origin: APP_ORIGIN,
    });
    const tampered = {
      ...fresh,
      response: {
        ...fresh.response,
        signature: Buffer.from('not a signature').toString('base64url'),
      },
    };
    expect((await exchange(app, tampered)).status).toBe(400);
  });
});

describe('checkPasskeyAssertion against SimpleWebAuthn’s fixture', () => {
  // packages/server/src/authentication/verifyAuthenticationResponse.test.ts:
  // "should verify an assertion response"
  const response = {
    clientExtensionResults: {},
    id: 'KEbWNCc7NgaYnUyrNeFGX9_3Y-8oJ3KwzjnaiD1d1LVTxR7v3CaKfCz2Vy_g_MHSh7yJ8yL0Pxg6jo_o0hYiew',
    rawId:
      'KEbWNCc7NgaYnUyrNeFGX9_3Y-8oJ3KwzjnaiD1d1LVTxR7v3CaKfCz2Vy_g_MHSh7yJ8yL0Pxg6jo_o0hYiew',
    response: {
      authenticatorData: 'PdxHEOnAiLIp26idVjIguzn3Ipr_RlsKZWsa-5qK-KABAAAAkA==',
      clientDataJSON:
        'eyJjaGFsbGVuZ2UiOiJkRzkwWVd4c2VWVnVhWEYxWlZaaGJIVmxSWFpsY25sVWFXMWwiLCJjbGllbnRFeHRlbnNpb25zIjp7fSwiaGFzaEFsZ29yaXRobSI6IlNIQS0yNTYiLCJvcmlnaW4iOiJodHRwczovL2Rldi5kb250bmVlZGEucHciLCJ0eXBlIjoid2ViYXV0aG4uZ2V0In0=',
      signature:
        'MEUCIQDYXBOpCWSWq2Ll4558GJKD2RoWg958lvJSB_GdeokxogIgWuEVQ7ee6AswQY0OsuQ6y8Ks6jhd45bDx92wjXKs900=',
    },
    type: 'public-key' as const,
  };
  const passkey = {
    counter: 143,
    publicKey: new Uint8Array(
      Buffer.from(
        'pQECAyYgASFYIIheFp-u6GvFT2LNGovf3ZrT0iFVBsA_76rRysxRG9A1Ilgg8WGeA6hPmnab0HAViUYVRkwTNcN77QBf_RR0dv3lIvQ',
        'base64url',
      ),
    ),
    transports: [],
  };
  const challenge = Buffer.from('totallyUniqueValueEveryTime').toString(
    'base64url',
  );
  const rp = {
    id: 'dev.dontneeda.pw',
    origins: ['https://dev.dontneeda.pw'],
  };

  // The fixture's authenticator only tested presence (flags: UP), which we
  // accept under `userVerification: 'preferred'` (returning its new counter)
  it('verifies it and returns its new counter even with UP-only flags', async () => {
    await expect(
      checkPasskeyAssertion({
        challenge,
        id: response.id,
        passkey,
        response,
        rp,
      }),
    ).resolves.toBe(144);
  });

  it('refuses it for another origin or RP ID first', async () => {
    await expect(
      checkPasskeyAssertion({
        challenge,
        id: response.id,
        passkey,
        response,
        rp: { ...rp, origins: ['https://auth.tvseri.es'] },
      }),
    ).rejects.toThrow(/origin/);
    await expect(
      checkPasskeyAssertion({
        challenge,
        id: response.id,
        passkey,
        response,
        rp: { ...rp, id: 'tvseri.es' },
      }),
    ).rejects.toThrow(/RP ID/);
  });
});

describe('the two passkey providers', () => {
  it('each go by their own issuer key, so logs and the issuer tell them apart', () => {
    const signIn = createPasskeySignIn({
      accounts: {
        find: async () => undefined,
        findUser: async () => null,
        recordUse: async () => false,
      },
      challengeKey: 'key',
      rp: { id: 'localhost', origins: [ORIGIN] },
    });
    expect(PasskeyProvider(signIn, () => undefined).type).toBe(PASSKEY);
    expect(PasskeyNativeProvider(signIn).type).toBe(PASSKEY_NATIVE);
  });
});
