import { createTestAuthenticator } from '@tvseri.es/utils/passkeyAuthenticator';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  accountGone,
  answerApiReads,
  appRequest,
  useStubApi,
  verifyStubToken,
} from '../../_lib/testing/appCall';
import { expectContract } from '../../_lib/testing/contract';

// after `appCall`: the fixtures' image URLs are fixed when first evaluated
const [{ VIEWERS }, { passkeysOf, resetPasskeys, setPasskeys }] =
  await Promise.all([
    import('../../../../../../e2e/stub-api/fixtures/show/store.ts'),
    import('../../../../../../e2e/stub-api/fixtures/settings/passkeys.ts'),
  ]);

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const [{ GET, POST }, options] = await Promise.all([
  import('./route'),
  import('./options/route'),
]);

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
  resetPasskeys();
});

const b64url = (text: string) => Buffer.from(text).toString('base64url');

const list = (viewer: string | null) =>
  GET(appRequest('/me/passkeys', { viewer }), undefined);

/** The add's first step: the challenge the platform provider signs */
const start = async (viewer: string) => {
  const res = await options.POST(
    appRequest('/me/passkeys/options', { method: 'POST', viewer }),
    undefined,
  );
  return { body: await res.json(), res };
};

const add = (viewer: string, body: unknown) =>
  POST(
    appRequest('/me/passkeys', {
      body: JSON.stringify(body),
      method: 'POST',
      viewer,
    }),
    undefined,
  );

/** The platform's registration, as the app sends it (fixed bytes) */
const registration = (
  challenge: string,
  credentialId = b64url('rae-phone'),
) => ({
  attestationObject: b64url('stub-attestation'),
  clientDataJSON: b64url(
    JSON.stringify({
      challenge,
      crossOrigin: false,
      origin: 'https://localhost',
      type: 'webauthn.create',
    }),
  ),
  credentialId,
  name: 'iPhone 17 Pro',
});

describe('GET /api/app/me/passkeys', () => {
  it('lists the member’s passkeys, newest first, with Add offered', async () => {
    const res = await list(VIEWERS.alex.id);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    const body = await res.json();
    expect(body).toEqual({
      canAdd: true,
      offer: false,
      passkeys: [
        {
          createdAt: '2026-11-03T09:00:00.000Z',
          id: b64url('stub-passkey-alex-mac'),
          lastUsedAt: null,
          name: 'Mac',
        },
        {
          createdAt: '2026-10-03T18:20:00.000Z',
          id: b64url('stub-passkey-alex-iphone'),
          lastUsedAt: '2026-11-11T08:15:00.000Z',
          name: 'iPhone',
        },
      ],
      words: expect.objectContaining({
        errors: expect.objectContaining({
          reauth: 'For your security, adding a passkey needs a recent sign-in.',
        }),
        lede: 'Sign in with your face, fingerprint or screen lock instead of an email code.',
        reauthAction: 'Sign in again',
      }),
    });
    await expectContract('passkeys', 'listed', body);
  });

  it('offers one to an account made in the last day that has none', async () => {
    const body = await (await list(VIEWERS.nina.id)).json();
    expect(body).toMatchObject({ canAdd: true, offer: true, passkeys: [] });
    await expectContract('passkeys', 'offer', body);
  });

  it('is Unauthorized without a token', async () => {
    const res = await list(null);
    expect(res.status).toBe(401);
  });
});

describe('POST /api/app/me/passkeys', () => {
  it('is the sign-out for a gone account', async () => {
    const { body: creation } = await start(VIEWERS.rae.id);
    answerApiReads(['/me/passkeys'], accountGone);
    const res = await add(VIEWERS.rae.id, registration(creation.challenge));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'AccountGone' });
  });

  it('adds the platform’s passkey under the name it sends, answering the list', async () => {
    const { body: creation } = await start(VIEWERS.rae.id);
    const res = await add(VIEWERS.rae.id, registration(creation.challenge));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    const body = await res.json();
    expect(body).toMatchObject({
      canAdd: true,
      offer: false,
      passkeys: [
        {
          createdAt: '2026-11-12T12:00:00.000Z',
          id: b64url('rae-phone'),
          lastUsedAt: null,
          name: 'iPhone 17 Pro',
        },
      ],
    });
    await expectContract('passkeys', 'added', body);
  });

  it('sends the registration on as a platform passkey’s, as a browser’s would be', async () => {
    const { body: creation } = await start(VIEWERS.rae.id);
    await add(VIEWERS.rae.id, registration(creation.challenge));
    const [, init] =
      vi
        .mocked(fetch)
        .mock.calls.find(
          ([url, call]) =>
            new URL(String(url)).pathname === '/me/passkeys' &&
            call?.method === 'POST',
        ) ?? [];
    expect(JSON.parse(String(init?.body))).toEqual({
      name: 'iPhone 17 Pro',
      response: {
        authenticatorAttachment: 'platform',
        clientExtensionResults: {},
        id: b64url('rae-phone'),
        rawId: b64url('rae-phone'),
        response: {
          attestationObject: b64url('stub-attestation'),
          clientDataJSON: registration(creation.challenge).clientDataJSON,
          transports: ['internal', 'hybrid'],
        },
        type: 'public-key',
      },
    });
  });

  it('takes a real authenticator’s registration', async () => {
    const { body: creation } = await start(VIEWERS.rae.id);
    const authenticator = createTestAuthenticator();
    const created = authenticator.register(
      {
        challenge: creation.challenge,
        rp: { id: creation.rpId },
        user: { id: creation.userId },
      },
      { origin: `https://${creation.rpId}` },
    );
    const res = await add(VIEWERS.rae.id, {
      attestationObject: created.response.attestationObject,
      clientDataJSON: created.response.clientDataJSON,
      credentialId: created.id,
      name: 'iPhone',
    });
    expect(res.status).toBe(200);
    expect(passkeysOf(VIEWERS.rae.id).map((p) => p.id)).toEqual([
      authenticator.id,
    ]);
  });

  it('is PasskeyNotVerified when the challenge was never asked for or is used', async () => {
    const res = await add(VIEWERS.rae.id, registration(b64url('made-up')));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body).toEqual({ error: 'PasskeyNotVerified' });
    await expectContract('error', 'passkey-not-verified', body);
  });

  it('is PasskeyAlreadyAdded for a passkey on an account already', async () => {
    const { body: creation } = await start(VIEWERS.rae.id);
    const res = await add(
      VIEWERS.rae.id,
      registration(creation.challenge, b64url('stub-passkey-alex-mac')),
    );
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body).toEqual({ error: 'PasskeyAlreadyAdded' });
    await expectContract('error', 'passkey-already-added', body);
    expect(passkeysOf(VIEWERS.rae.id)).toEqual([]);
  });

  it.each([
    ['no name', { name: undefined }],
    ['an empty name', { name: ' ' }],
    ['a credential id that isn’t base64url', { credentialId: 'a b' }],
    ['a key the contract doesn’t know', { extra: true }],
  ])('refuses %s with InvalidRequest, adding nothing', async (_, change) => {
    const { body: creation } = await start(VIEWERS.rae.id);
    const res = await add(VIEWERS.rae.id, {
      ...registration(creation.challenge),
      ...change,
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'InvalidRequest' });
    expect(passkeysOf(VIEWERS.rae.id)).toEqual([]);
  });

  it('is PasskeyLimit when the account fills up between the two steps', async () => {
    const { body: creation } = await start(VIEWERS.rae.id);
    setPasskeys(
      VIEWERS.rae.id,
      Array.from({ length: 10 }, (_, index) => ({
        createdAt: '2026-11-01T10:00:00.000Z',
        id: b64url(`rae-${index}`),
        lastUsedAt: null,
        name: 'Passkey',
        transports: [],
      })),
    );
    const res = await add(VIEWERS.rae.id, registration(creation.challenge));
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'PasskeyLimit' });
  });
});
