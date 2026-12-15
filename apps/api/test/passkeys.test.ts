import { passkeyClaimKey } from '@tvseri.es/utils';
import { sendEmail } from '@tvseri.es/utils/email';
import { createTestAuthenticator } from '@tvseri.es/utils/passkeyAuthenticator';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { checkPasskeyRegistration } from '@/lib/passkeys/registration';
import { db, sentEmails } from './db';
import { request } from './request';
import { OTHER_USER_ID, seedUser, USER_ID } from './seed';

// vitest.config.ts: the stage's domain is tvseri.test
const SITE = 'https://www.tvseri.test';
const APP = 'https://tvseri.test';

type Options = Readonly<{
  challenge: string;
  excludeCredentials?: ReadonlyArray<{ id: string }>;
  rp: { id?: string; name: string };
  user: { id: string; name: string; displayName: string };
  authenticatorSelection?: Record<string, unknown>;
}>;

const startAdd = async (as = USER_ID) => {
  const res = await request('/me/passkeys/options', { as, method: 'POST' });
  expect(res.status).toBe(200);
  return (await res.json()) as Options;
};

const finishAdd = (body: unknown, as = USER_ID) =>
  request('/me/passkeys', { as, body, method: 'POST' });

const addPasskey = async (
  name: string,
  as = USER_ID,
  authenticator = createTestAuthenticator(),
) => {
  const options = await startAdd(as);
  const res = await finishAdd(
    { name, response: authenticator.register(options, { origin: SITE }) },
    as,
  );
  expect(res.status).toBe(200);
  return authenticator;
};

const list = async (as = USER_ID) => {
  const res = await request('/me/passkeys', { as });
  expect(res.status).toBe(200);
  return ((await res.json()) as { passkeys: Array<Record<string, unknown>> })
    .passkeys;
};

afterEach(() => {
  vi.useRealTimers();
});

describe('passkeys need a session', () => {
  it('lists, starts, adds, renames and removes nothing without one', async () => {
    seedUser();
    const responses = await Promise.all([
      request('/me/passkeys'),
      request('/me/passkeys/options', { method: 'POST' }),
      request('/me/passkeys', { body: {}, method: 'POST' }),
      request('/me/passkeys/abc', { body: { name: 'x' }, method: 'PATCH' }),
      request('/me/passkeys/abc', { method: 'DELETE' }),
    ]);
    expect(responses.map((res) => res.status)).toEqual([
      401, 401, 401, 401, 401,
    ]);
  });

  it('refuses an account being deleted, as every signed-in route does', async () => {
    seedUser({ deletionRequestedAt: '2026-12-01T00:00:00.000Z' });
    const res = await request('/me/passkeys/options', {
      as: USER_ID,
      method: 'POST',
    });
    expect(res.status).toBe(401);
  });
});

describe('adding a passkey', () => {
  it('asks for a discoverable passkey on the stage domain, for this account', async () => {
    seedUser({ name: 'Rae Rivers' });
    const options = await startAdd();
    expect(options.rp).toEqual({ id: 'tvseri.test', name: 'tvseri.es' });
    expect(options.user).toEqual({
      displayName: 'Rae Rivers',
      id: Buffer.from(USER_ID).toString('base64url'),
      name: `user-${USER_ID.slice(-4).toLowerCase()}@example.com`,
    });
    expect(options.authenticatorSelection).toMatchObject({
      residentKey: 'required',
      userVerification: 'preferred',
    });
  });

  it('keeps the passkey under its device name and lists it', async () => {
    seedUser();
    vi.useFakeTimers({ now: new Date('2026-12-13T10:00:00.000Z') });
    const authenticator = await addPasskey('iPhone');
    expect(await list()).toEqual([
      {
        createdAt: '2026-12-13T10:00:00.000Z',
        id: authenticator.id,
        lastUsedAt: null,
        name: 'iPhone',
      },
    ]);
    // A sign-in finds the account from the credential
    expect(
      db.table('Users').get({ pk: passkeyClaimKey(authenticator.id) }),
    ).toEqual({ pk: passkeyClaimKey(authenticator.id), userId: USER_ID });
  });

  it('takes a passkey made in the app, whose origin is the bare domain', async () => {
    seedUser();
    const options = await startAdd();
    const response = createTestAuthenticator().register(options, {
      origin: APP,
    });
    expect((await finishAdd({ name: 'iPhone', response })).status).toBe(200);
  });

  it('names a passkey without a name "Passkey"', async () => {
    seedUser();
    const options = await startAdd();
    const response = createTestAuthenticator().register(options, {
      origin: SITE,
    });
    await finishAdd({ response });
    expect((await list())[0]?.name).toBe('Passkey');
  });

  it('refuses a passkey made on another site', async () => {
    seedUser();
    const options = await startAdd();
    const response = createTestAuthenticator().register(options, {
      origin: 'https://www.tvseri.es.evil.test',
    });
    expect((await finishAdd({ response })).status).toBe(400);
    expect(await list()).toEqual([]);
  });

  it('refuses a passkey for another relying party', async () => {
    seedUser();
    const options = await startAdd();
    const response = createTestAuthenticator().register(options, {
      origin: SITE,
      rpId: 'evil.test',
    });
    expect((await finishAdd({ response })).status).toBe(400);
  });

  it('uses a challenge once: the same answer again is refused', async () => {
    seedUser();
    const options = await startAdd();
    const response = createTestAuthenticator().register(options, {
      origin: SITE,
    });
    expect((await finishAdd({ response })).status).toBe(200);
    expect((await finishAdd({ response })).status).toBe(400);
  });

  it('refuses an answer to another challenge, or with none started', async () => {
    seedUser();
    const authenticator = createTestAuthenticator();
    const stale = await startAdd();
    await startAdd();
    const response = authenticator.register(stale, { origin: SITE });
    expect((await finishAdd({ response })).status).toBe(400);
    // That try used the newer challenge up too
    const again = authenticator.register(stale, { origin: SITE });
    expect((await finishAdd({ response: again })).status).toBe(400);
  });

  it('refuses a challenge older than five minutes', async () => {
    seedUser();
    vi.useFakeTimers({ now: new Date('2026-12-13T10:00:00.000Z') });
    const options = await startAdd();
    vi.setSystemTime(new Date('2026-12-13T10:05:01.000Z'));
    const response = createTestAuthenticator().register(options, {
      origin: SITE,
    });
    expect((await finishAdd({ response })).status).toBe(400);
  });

  it('accepts a passkey whose provider returned UV=0 (e.g. unlocked 1Password on iOS)', async () => {
    seedUser();
    const options = await startAdd();
    const response = createTestAuthenticator({ unverified: true }).register(
      options,
      { origin: SITE },
    );
    expect((await finishAdd({ response })).status).toBe(200);
  });

  it('tells the browser which passkeys the account already has', async () => {
    seedUser();
    const first = await addPasskey('Mac');
    const options = await startAdd();
    expect(options.excludeCredentials?.map(({ id }) => id)).toEqual([first.id]);
  });

  it('never gives one passkey to two accounts', async () => {
    seedUser();
    seedUser({ id: OTHER_USER_ID });
    const authenticator = await addPasskey('Mac');
    const options = await startAdd(OTHER_USER_ID);
    const response = authenticator.register(options, { origin: SITE });
    const res = await finishAdd({ response }, OTHER_USER_ID);
    expect(res.status).toBe(409);
    expect(await list(OTHER_USER_ID)).toEqual([]);
  });

  it('stops at ten passkeys', async () => {
    seedUser();
    for (let i = 0; i < 10; i++) {
      await addPasskey(`Key ${i}`);
    }
    const res = await request('/me/passkeys/options', {
      as: USER_ID,
      method: 'POST',
    });
    expect(res.status).toBe(409);
    expect(await list()).toHaveLength(10);
    const listed = await request('/me/passkeys', { as: USER_ID });
    expect(await listed.json()).toMatchObject({ canAdd: false });
  });

  it('refuses a name past 50 characters', async () => {
    seedUser();
    const options = await startAdd();
    const response = createTestAuthenticator().register(options, {
      origin: SITE,
    });
    expect((await finishAdd({ name: 'x'.repeat(51), response })).status).toBe(
      400,
    );
  });
});

describe('adding a passkey asks for a recent sign-in', () => {
  const now = Date.parse('2026-12-13T10:00:00.000Z');
  const secondsAgo = (seconds: number) => now / 1000 - seconds;

  it('starts for a session signed in under ten minutes ago', async () => {
    seedUser();
    vi.useFakeTimers({ now });
    const res = await request('/me/passkeys/options', {
      as: USER_ID,
      method: 'POST',
      signedInAt: secondsAgo(9 * 60),
    });
    expect(res.status).toBe(200);
  });

  it('refuses to start for an older sign-in, or one from before the claim', async () => {
    seedUser();
    vi.useFakeTimers({ now });
    for (const signedInAt of [secondsAgo(10 * 60 + 1), null]) {
      const res = await request('/me/passkeys/options', {
        as: USER_ID,
        method: 'POST',
        signedInAt,
      });
      expect(res.status).toBe(403);
      expect(await res.json()).toMatchObject({ message: 'ReauthRequired' });
    }
  });

  it('refuses to finish once the sign-in is older, and keeps nothing', async () => {
    seedUser();
    vi.useFakeTimers({ now });
    const options = await startAdd();
    vi.setSystemTime(now + 10 * 60 * 1000 + 1000);
    const res = await request('/me/passkeys', {
      as: USER_ID,
      body: {
        response: createTestAuthenticator().register(options, {
          origin: SITE,
        }),
      },
      method: 'POST',
      signedInAt: secondsAgo(0),
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ message: 'ReauthRequired' });
    expect(await list()).toEqual([]);
  });

  it('lists, renames and removes with any session', async () => {
    seedUser();
    const { id } = await addPasskey('Mac');
    const old = { as: USER_ID, signedInAt: null };
    expect((await request('/me/passkeys', old)).status).toBe(200);
    const renamed = await request(`/me/passkeys/${id}`, {
      ...old,
      body: { name: 'Work Mac' },
      method: 'PATCH',
    });
    expect(renamed.status).toBe(200);
    const removed = await request(`/me/passkeys/${id}`, {
      ...old,
      method: 'DELETE',
    });
    expect(removed.status).toBe(200);
  });
});

describe('the email after a passkey is added', () => {
  it('tells the member which passkey, when, and what to do if it wasn’t them', async () => {
    vi.useFakeTimers({
      now: Date.parse('2026-12-15T14:03:27.000Z'),
      toFake: ['Date'],
    });
    seedUser();
    await addPasskey('Work <Mac> & co');

    expect(sentEmails).toHaveLength(1);
    const [mail] = sentEmails;
    expect(mail?.recipient).toBe('user-aaaa@example.com');
    expect(mail?.subject).toBe('A passkey was added to your tvseri.es account');
    expect(mail?.text).toBe(
      'A passkey was added to your tvseri.es account.\n\n' +
        'Work <Mac> & co\nAdded Dec 15, 2026 at 14:03 UTC\n\n' +
        'Wasn’t you? Remove it in Settings → Passkeys on tvseri.es.\n',
    );
    // The member's own name for it never reaches the HTML as markup
    expect(mail?.html).toContain('Work &lt;Mac&gt; &amp; co');
    expect(mail?.html).not.toContain('<Mac>');
    expect(mail?.html).toContain('Added Dec 15, 2026 at 14:03 UTC');
  });

  it('keeps the passkey when the email fails', async () => {
    vi.mocked(sendEmail).mockRejectedValueOnce(new Error('SES is down'));
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    seedUser();
    await addPasskey('iPhone');
    expect((await list()).map(({ name }) => name)).toEqual(['iPhone']);
    expect(logged).toHaveBeenCalled();
  });

  it('sends nothing to an account without an address', async () => {
    seedUser({ email: undefined, gsi1pk: undefined });
    await addPasskey('iPhone');
    expect(sentEmails).toEqual([]);
    expect(await list()).toHaveLength(1);
  });

  it('sends nothing when the add is refused', async () => {
    seedUser();
    const options = await startAdd();
    const body = {
      name: 'iPhone',
      response: createTestAuthenticator().register(options, { origin: SITE }),
    };
    expect((await finishAdd(body)).status).toBe(200);
    expect((await finishAdd(body)).status).toBe(400);
    expect(sentEmails).toHaveLength(1);
  });
});

describe('the offer after sign-up', () => {
  it('offers a new account without a passkey one, until it has one', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-13T10:00:00.000Z') });
    seedUser({ createdAt: '2026-12-13T09:00:00.000Z' });
    const before = await request('/me/passkeys', { as: USER_ID });
    expect(await before.json()).toEqual({
      canAdd: true,
      offer: true,
      passkeys: [],
    });
    await addPasskey('iPhone');
    const after = await request('/me/passkeys', { as: USER_ID });
    expect(await after.json()).toMatchObject({ canAdd: true, offer: false });
  });

  it('never offers an account older than a day', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-13T10:00:00.000Z') });
    seedUser({ createdAt: '2026-12-11T09:00:00.000Z' });
    const res = await request('/me/passkeys', { as: USER_ID });
    expect(await res.json()).toMatchObject({ offer: false });
  });
});

describe('renaming and removing a passkey', () => {
  it('renames one, trimmed', async () => {
    seedUser();
    const { id } = await addPasskey('iPhone');
    const res = await request(`/me/passkeys/${id}`, {
      as: USER_ID,
      body: { name: '  Rae’s iPhone ' },
      method: 'PATCH',
    });
    expect(res.status).toBe(200);
    expect(((await res.json()) as { passkeys: unknown[] }).passkeys).toEqual([
      expect.objectContaining({ id, name: 'Rae’s iPhone' }),
    ]);
  });

  it('removes one, and its claim with it', async () => {
    seedUser();
    const kept = await addPasskey('Mac');
    const gone = await addPasskey('iPhone');
    const res = await request(`/me/passkeys/${gone.id}`, {
      as: USER_ID,
      method: 'DELETE',
    });
    expect(res.status).toBe(200);
    expect((await list()).map(({ id }) => id)).toEqual([kept.id]);
    expect(
      db.table('Users').get({ pk: passkeyClaimKey(gone.id) }),
    ).toBeUndefined();
  });

  it('removes one whose claim is already gone', async () => {
    seedUser();
    const { id } = await addPasskey('iPhone');
    db.table('Users').delete({ pk: passkeyClaimKey(id) });
    const res = await request(`/me/passkeys/${id}`, {
      as: USER_ID,
      method: 'DELETE',
    });
    expect(res.status).toBe(200);
    expect(await list()).toEqual([]);
  });

  it('never touches another account’s passkey', async () => {
    seedUser();
    seedUser({ id: OTHER_USER_ID });
    const { id } = await addPasskey('Mac');
    const rename = await request(`/me/passkeys/${id}`, {
      as: OTHER_USER_ID,
      body: { name: 'Mine now' },
      method: 'PATCH',
    });
    const remove = await request(`/me/passkeys/${id}`, {
      as: OTHER_USER_ID,
      method: 'DELETE',
    });
    expect([rename.status, remove.status]).toEqual([404, 404]);
    expect(await list()).toEqual([
      expect.objectContaining({ id, name: 'Mac' }),
    ]);
    expect(db.table('Users').get({ pk: passkeyClaimKey(id) })).toBeDefined();
  });
});

describe('checkPasskeyRegistration against SimpleWebAuthn’s fixture', () => {
  // packages/server/src/registration/verifyRegistrationResponse.test.ts:
  // "should verify None attestation"
  const response = {
    clientExtensionResults: {},
    id: 'AdKXJEch1aV5Wo7bj7qLHskVY4OoNaj9qu8TPdJ7kSAgUeRxWNngXlcNIGt4gexZGKVGcqZpqqWordXb_he1izY',
    rawId:
      'AdKXJEch1aV5Wo7bj7qLHskVY4OoNaj9qu8TPdJ7kSAgUeRxWNngXlcNIGt4gexZGKVGcqZpqqWordXb_he1izY',
    response: {
      attestationObject:
        'o2NmbXRkbm9uZWdhdHRTdG10oGhhdXRoRGF0YVjFPdxHEOnAiLIp26idVjIguzn3Ipr_RlsKZWsa-5qK-KBFAAAAAAAAAAAAAAAAAAAAAAAAAAAAQQHSlyRHIdWleVqO24-6ix7JFWODqDWo_arvEz3Se5EgIFHkcVjZ4F5XDSBreIHsWRilRnKmaaqlqK3V2_4XtYs2pQECAyYgASFYID5PQTZQQg6haZFQWFzqfAOyQ_ENsMH8xxQ4GRiNPsqrIlggU8IVUOV8qpgk_Jh-OTaLuZL52KdX1fTht07X4DiQPow',
      clientDataJSON:
        'eyJ0eXBlIjoid2ViYXV0aG4uY3JlYXRlIiwiY2hhbGxlbmdlIjoiYUVWalkxQlhkWHBwVURBd1NEQndOV2Q0YURKZmRUVmZVRU0wVG1WWloyUSIsIm9yaWdpbiI6Imh0dHBzOlwvXC9kZXYuZG9udG5lZWRhLnB3IiwiYW5kcm9pZFBhY2thZ2VOYW1lIjoib3JnLm1vemlsbGEuZmlyZWZveCJ9',
      transports: [],
    },
    type: 'public-key' as const,
  };
  const challenge = Buffer.from('hEccPWuziP00H0p5gxh2_u5_PC4NeYgd').toString(
    'base64url',
  );
  const rp = { id: 'dev.dontneeda.pw', origins: ['https://dev.dontneeda.pw'] };

  it('keeps the credential’s key with a counter of 0', async () => {
    const checked = await checkPasskeyRegistration({ challenge, response, rp });
    expect(checked.id).toBe(response.id);
    expect(checked.counter).toBe(0);
    expect(Buffer.from(checked.publicKey).toString('base64url')).toBe(
      'pQECAyYgASFYID5PQTZQQg6haZFQWFzqfAOyQ_ENsMH8xxQ4GRiNPsqrIlggU8IVUOV8qpgk_Jh-OTaLuZL52KdX1fTht07X4DiQPow',
    );
  });

  it('refuses it for another origin or relying party', async () => {
    await expect(
      checkPasskeyRegistration({
        challenge,
        response,
        rp: { ...rp, origins: ['https://www.tvseri.es'] },
      }),
    ).rejects.toThrow();
    await expect(
      checkPasskeyRegistration({
        challenge,
        response,
        rp: { ...rp, id: 'tvseri.es' },
      }),
    ).rejects.toThrow();
  });
});
