import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { settingsOf } from '../../../../../e2e/stub-api/fixtures/settings/store.ts';
import { VIEWERS } from '../../../../../e2e/stub-api/fixtures/show/store.ts';
import {
  stubApiFetch,
  stubToken,
} from '../../../../../e2e/stub-api/inProcess.ts';
import { expectContract } from '../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
// The build gate's config read (`'use cache'`) runs uncached here, against
// the stub API's /config; a delete expires the member's pages
const revalidateTag = vi.hoisted(() => vi.fn());
vi.mock('next/cache', () => ({ cacheLife: () => undefined, revalidateTag }));

const { DELETE, GET, PUT } = await import('./route');

const fetchStub = await stubApiFetch();

/** The app's request for `id`: its token, its build, a phone in the US */
const call = (id: string, build = '1') =>
  GET(
    new NextRequest('https://www.tvseri.es/api/app/me', {
      headers: {
        authorization: `Bearer ${stubToken(id)}`,
        'x-client-platform': 'ios',
        'x-client-version': build,
        'x-vercel-ip-country': 'US',
      },
    }),
    undefined,
  );

beforeEach(() => {
  vi.stubEnv('API_URL', 'https://api.test');
  vi.stubEnv('API_KEY', 'stub');
  vi.stubGlobal('fetch', vi.fn(fetchStub));
  authClient.verify.mockImplementation(async () => ({
    aud: 'ios',
    subject: {
      properties: { id: VIEWERS.alex.id, role: 'user' },
      type: 'user',
    },
  }));
});

describe('GET /api/app/me', () => {
  it('answers the member: names, email and the saved region over the phone’s', async () => {
    const res = await call(VIEWERS.alex.id);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      // the app's welcome after the sign-in that made the account (`isFirstSignIn`)
      createdAt: expect.any(String),
      email: 'alex@example.com',
      id: VIEWERS.alex.id,
      name: 'Alex Example',
      region: 'GB',
      username: 'alex',
      // a member from before the welcome: it never opens for them
      welcomeSeen: false,
    });
    await expectContract('me', 'member', body);
  });

  it('asks the API as the app, with its build, so its metrics count the build', async () => {
    const res = await call(VIEWERS.alex.id, '7');
    expect(res.status).toBe(200);
    // Beside the build gate's config read (cached across requests in
    // production): one call for the member
    const calls = vi
      .mocked(fetch)
      .mock.calls.filter(([url]) => !String(url).endsWith('/config'));
    expect(calls).toHaveLength(1);
    const [url, init] = calls[0] ?? [];
    expect(String(url)).toBe('https://api.test/me');
    const headers = new Headers(init?.headers);
    expect(headers.get('x-client-platform')).toBe('ios');
    expect(headers.get('x-client-version')).toBe('7');
  });

  it('passes AccountGone through for a member whose deletion was asked for: the app signs out', async () => {
    const state = settingsOf(VIEWERS.kit.id);
    if (!state) {
      throw new Error('kit has no settings state');
    }
    state.deletionRequestedAt = Date.now();
    try {
      const res = await call(VIEWERS.kit.id);
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: 'AccountGone' });
    } finally {
      delete state.deletionRequestedAt;
    }
  });

  it('is a failed read, not a sign-out, when the API finds no member', async () => {
    const res = await call('01STUBNOBODY00000000000000');
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });
});

/** The app's Delete account: the typed username as `confirm` */
const remove = (id: string, body: unknown) =>
  DELETE(
    new NextRequest('https://www.tvseri.es/api/app/me', {
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: {
        authorization: `Bearer ${stubToken(id)}`,
        'content-type': 'application/json',
        'x-client-platform': 'ios',
        'x-client-version': '1',
      },
      method: 'DELETE',
    }),
    undefined,
  );

/** kit's settings state, put back after a test that deletes kit */
const kit = () => {
  const state = settingsOf(VIEWERS.kit.id);
  if (!state) {
    throw new Error('kit has no settings state');
  }
  return state;
};

describe('DELETE /api/app/me', () => {
  it('deletes the account when the typed username is the member’s, as the web does', async () => {
    const state = kit();
    const { plex } = state;
    try {
      const res = await remove(VIEWERS.kit.id, {
        confirm: ` ${state.user.username} `,
      });
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe('private, no-store');
      const body = await res.json();
      expect(body).toEqual({ deleted: true });
      await expectContract('me-delete', 'deleted', body);
      expect(state.deletionRequestedAt).toBeDefined();
      // The member's pages go with the account
      expect(revalidateTag).toHaveBeenCalled();
    } finally {
      delete state.deletionRequestedAt;
      state.plex = plex;
    }
  });

  it('refuses another username with UsernameMismatch and deletes nothing', async () => {
    const res = await remove(VIEWERS.kit.id, { confirm: 'someone-else' });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body).toEqual({ error: 'UsernameMismatch' });
    await expectContract('error', 'username-mismatch', body);
    expect(kit().deletionRequestedAt).toBeUndefined();
  });

  it.each([
    ['an empty username', { confirm: '' }],
    ['no username', {}],
    ['no body', undefined],
  ])('refuses %s the same way', async (_, body) => {
    const res = await remove(VIEWERS.kit.id, body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'UsernameMismatch' });
    expect(kit().deletionRequestedAt).toBeUndefined();
  });

  it('passes AccountGone through for an account already being deleted: the app signs out', async () => {
    const state = kit();
    state.deletionRequestedAt = Date.now();
    try {
      const res = await remove(VIEWERS.kit.id, {
        confirm: state.user.username,
      });
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: 'AccountGone' });
    } finally {
      delete state.deletionRequestedAt;
    }
  });
});

/** The app's profile save: both fields, as the form holds them */
const save = (id: string, body: unknown) =>
  PUT(
    new NextRequest('https://www.tvseri.es/api/app/me', {
      body: typeof body === 'string' ? body : JSON.stringify(body),
      headers: {
        authorization: `Bearer ${stubToken(id)}`,
        'content-type': 'application/json',
        'x-client-platform': 'ios',
        'x-client-version': '1',
        'x-vercel-ip-country': 'US',
      },
      method: 'PUT',
    }),
    undefined,
  );

/** rae, the settings viewer who writes; their account put back after each test */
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

describe('PUT /api/app/me', () => {
  it('saves a new name and username as the web does, answers the member, and expires the pages under both usernames', async () => {
    const state = rae();
    const before = state.user;
    try {
      const res = await save(VIEWERS.rae.id, {
        name: 'Rae Rivers',
        username: 'rae-rivers',
      });
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe('private, no-store');
      const body = await res.json();
      expect(body).toEqual({
        createdAt: before.createdAt,
        email: before.email ?? null,
        id: VIEWERS.rae.id,
        name: 'Rae Rivers',
        region: 'GB',
        username: 'rae-rivers',
        welcomeSeen: false,
      });
      await expectContract('me', 'saved', body);
      expect(JSON.parse(String(writesToMe()[0]?.[1]?.body))).toEqual({
        name: 'Rae Rivers',
        username: 'rae-rivers',
      });
      const tags = revalidateTag.mock.calls.map(([tag]) => String(tag));
      expect(tags.some((tag) => tag.includes('rae-rivers'))).toBe(true);
      expect(tags.some((tag) => tag.includes(before.username))).toBe(true);
    } finally {
      state.user = before;
    }
  });

  it('sends only what changed, and nothing when nothing did', async () => {
    const state = rae();
    const before = state.user;
    try {
      const same = await save(VIEWERS.rae.id, {
        name: before.name ?? '',
        username: before.username,
      });
      expect(same.status).toBe(200);
      expect(writesToMe()).toEqual([]);
      await save(VIEWERS.rae.id, {
        name: 'Rae Rivers',
        username: before.username,
      });
      expect(JSON.parse(String(writesToMe()[0]?.[1]?.body))).toEqual({
        name: 'Rae Rivers',
      });
    } finally {
      state.user = before;
    }
  });

  it('refuses a username someone else has with UsernameTaken and saves nothing', async () => {
    const state = rae();
    const before = state.user;
    const res = await save(VIEWERS.rae.id, {
      name: before.name ?? '',
      username: 'avery',
    });
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body).toEqual({ error: 'UsernameTaken' });
    await expectContract('error', 'username-taken', body);
    expect(state.user).toBe(before);
  });

  it.each([
    ['a new username the slug rule refuses', { name: 'Rae', username: 'Rae!' }],
    ['a reserved username', { name: 'Rae', username: 'settings' }],
    ['a name over 128 characters', { name: 'x'.repeat(129), username: 'rae' }],
    ['a missing field', { name: 'Rae' }],
    ['a body that is no JSON', '{'],
  ])('refuses %s with InvalidRequest and saves nothing', async (_, body) => {
    const res = await save(VIEWERS.rae.id, body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'InvalidRequest' });
    expect(writesToMe()).toEqual([]);
  });
});
