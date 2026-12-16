import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  useStubApi,
  verifyStubToken,
} from '../../_lib/testing/appCall';
import { expectContract } from '../../_lib/testing/contract';

// after `appCall`: the fixtures' image URLs are fixed when first evaluated
const { VIEWERS } = await import(
  '../../../../../../e2e/stub-api/fixtures/show/store.ts'
);

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

/** rae, whose saved username the app sends along (`saved`), as the web's form holds it */
const check = (username: string, viewer: string | null = VIEWERS.rae.id) =>
  GET(
    appRequest(
      `/me/username-check?username=${encodeURIComponent(username)}&saved=rae`,
      { viewer },
    ),
    undefined,
  );

const profileReads = () =>
  vi
    .mocked(fetch)
    .mock.calls.filter(([url]) => new URL(String(url)).pathname === '/me');

const lookups = () =>
  vi
    .mocked(fetch)
    .mock.calls.filter(([url]) =>
      new URL(String(url)).pathname.startsWith('/user/by-username'),
    );

describe('GET /api/app/me/username-check', () => {
  it('says where the profile is for the saved username, without asking who has it', async () => {
    const res = await check('rae');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    const body = await res.json();
    expect(body).toEqual({
      canSave: true,
      message: 'Your profile is at tvseri.es/u/rae',
      tone: 'neutral',
    });
    await expectContract('username-check', 'saved', body);
    expect(lookups()).toEqual([]);
  });

  it('says a username someone else has is taken', async () => {
    const body = await (await check('avery')).json();
    expect(body).toEqual({
      canSave: false,
      message: 'tvseri.es/u/avery is taken',
      tone: 'bad',
    });
    await expectContract('username-check', 'taken', body);
  });

  it('says a free username is available, and that the old link stops working', async () => {
    const body = await (await check('rae-rivers')).json();
    expect(body).toEqual({
      canSave: true,
      message:
        'tvseri.es/u/rae-rivers is available · your old link stops working',
      tone: 'ok',
    });
    await expectContract('username-check', 'available', body);
  });

  it('drops the old-link note when asked with oldLink=0 (Welcome)', async () => {
    const res = await GET(
      appRequest('/me/username-check?username=rae-rivers&saved=rae&oldLink=0', {
        viewer: VIEWERS.rae.id,
      }),
      undefined,
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      canSave: true,
      message: 'tvseri.es/u/rae-rivers is available',
      tone: 'ok',
    });
  });

  it.each([
    ['ra', 'At least 3 characters'],
    ['x'.repeat(31), 'Use 30 characters or fewer.'],
    [
      'Rae Rivers',
      'Only lowercase letters, numbers and dashes: “rae-rivers” works',
    ],
    [
      'Tom & Jerry',
      'Only lowercase letters, numbers and dashes: “tom-and-jerry” works',
    ],
    ['!!!', 'Only lowercase letters, numbers and dashes'],
    ['settings', 'tvseri.es/u/settings is reserved'],
  ])(
    'words the rule for “%s” as the web form does, never asking who has it',
    async (draft, message) => {
      const body = await (await check(draft)).json();
      expect(body).toEqual({ canSave: false, message, tone: 'bad' });
      expect(lookups()).toEqual([]);
    },
  );

  it('keeps the suggestion in the contract', async () => {
    await expectContract(
      'username-check',
      'rule',
      await (await check('Rae Rivers')).json(),
    );
  });

  it('asks the API who has a name, never for the member’s profile: a check runs at every pause in typing', async () => {
    await check('rae-rivers');
    await check('rae');
    expect(profileReads()).toEqual([]);
  });

  it('refuses a check without the saved username', async () => {
    const res = await GET(
      appRequest('/me/username-check?username=rae-rivers', {
        viewer: VIEWERS.rae.id,
      }),
      undefined,
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'InvalidRequest' });
  });

  it('refuses a draft longer than a save takes, and 401s signed out', async () => {
    expect((await check('x'.repeat(129))).status).toBe(400);
    expect((await check('rae-rivers', null)).status).toBe(401);
  });
});
