import { beforeEach, describe, expect, it, vi } from 'vitest';

import { WELCOME_COPY } from '@/lib/welcome/copy';

import {
  accountGone,
  answerApiReads,
  appRequest,
  useStubApi,
  verifyStubToken,
} from '../_lib/testing/appCall';
import { expectContract } from '../_lib/testing/contract';

const [{ VIEWERS, reset }, { settingsOf }] = await Promise.all([
  import('../../../../../e2e/stub-api/fixtures/show/store.ts'),
  import('../../../../../e2e/stub-api/fixtures/settings/store.ts'),
]);

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));
// "Another one"'s handles, fixed so the contract holds still
vi.mock('@tvseri.es/utils', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tvseri.es/utils')>();
  let index = 0;
  const handles = ['calm-otter-412', 'brave-heron-118', 'quiet-wren-903'];
  return {
    ...actual,
    generateUsername: () => handles[index++ % handles.length] ?? 'x',
  };
});

const { GET } = await import('./route');
const { PUT } = await import('../me/welcome/route');
const { GET: ME } = await import('../me/route');

const nina = VIEWERS.nina.id;

/** Before renames were stamped: a handle of their own was chosen */
const LEGACY = '2025-06-01T00:00:00.000Z';

beforeEach(async () => {
  await useStubApi();
  // nina signs up today, after renames began stamping the username (13 Dec
  // 2026): her own handle counts only once she keeps or changes it
  vi.setSystemTime(Date.parse('2026-12-20T12:00:00Z'));
  authClient.verify.mockImplementation(verifyStubToken);
  reset('nina');
  const settings = settingsOf(nina);
  if (settings) {
    settings.user = {
      ...settings.user,
      createdAt: '2026-12-20T08:00:00.000Z',
      usernameChosenAt: undefined,
      watchProviders: [],
      welcomeDismissedAt: undefined,
      welcomeSeenAt: undefined,
    };
  }
});

describe('GET /api/app/welcome', () => {
  it('words every step and where a new member’s setup stands', async () => {
    const res = await GET(appRequest('/welcome', { viewer: nina }), undefined);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    const body = await res.json();
    expect(body.steps).toEqual([
      'services',
      'watching',
      'watched',
      'username',
      'history',
    ]);
    expect(body.username.current).toBe('nina');
    expect(body.setup).toMatchObject({
      count: '0 of 5 done',
      next: 'services',
    });
    // no service picked: Home's Spotlight pick, worded for the region
    expect(body.top?.label).toBe('Today’s top series');
    // the app's step connects in place: the web's words where it does too
    // (Chromium), never "only from a computer", and no website link
    expect(body.history.body).toBe(WELCOME_COPY.history.body);
    expect(body.history).not.toHaveProperty('link');
    await expectContract('welcome', 'new-member', body);
  });

  it('is refused signed out', async () => {
    const res = await GET(appRequest('/welcome', { viewer: null }), undefined);
    expect(res.status).toBe(401);
  });
});

describe('PUT /api/app/me/welcome', () => {
  const stamp = (body: unknown) =>
    PUT(
      appRequest('/me/welcome', {
        body: JSON.stringify(body),
        method: 'PUT',
        viewer: nina,
      }),
      undefined,
    );

  it.each([
    ['is the sign-out for a gone account', accountGone, 401, 'AccountGone'],
    [
      'is Failed while the API is away',
      () => Response.json({}, { status: 503 }),
      502,
      'Failed',
    ],
  ])('%s', async (_, answer, status, error) => {
    answerApiReads(['/me/welcome'], answer);
    const res = await stamp({ seen: true });
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error });
  });

  it('stamps the welcome as seen, which the app’s /me then says', async () => {
    const before = await (
      await ME(appRequest('/me', { viewer: nina }), undefined)
    ).json();
    expect(before.welcomeSeen).toBe(false);

    const res = await stamp({ seen: true });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      dismissed: false,
      usernameChosen: false,
      welcomeSeen: true,
    });
    await expectContract('welcome-stamped', 'seen', body);

    const after = await (
      await ME(appRequest('/me', { viewer: nina }), undefined)
    ).json();
    expect(after.welcomeSeen).toBe(true);
  });

  it('hides setup once dismissed without connecting apps', async () => {
    const res = await stamp({ dismissed: true });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      dismissed: true,
      usernameChosen: false,
      welcomeSeen: false,
    });
    const after = await (
      await GET(appRequest('/welcome', { viewer: nina }), undefined)
    ).json();
    expect(after.setup).toBeNull();
  });

  // Undo in the toast of Home's setup card close (`passes-spec` §1.9)
  it('brings setup back when the dismissal is undone', async () => {
    await stamp({ dismissed: true });
    const res = await stamp({ dismissed: false });
    expect(res.status).toBe(200);
    expect((await res.json()).dismissed).toBe(false);
    const after = await (
      await GET(appRequest('/welcome', { viewer: nina }), undefined)
    ).json();
    expect(after.setup).not.toBeNull();
  });

  it('counts keeping the username in the setup', async () => {
    await stamp({ usernameChosen: true });
    const res = await GET(appRequest('/welcome', { viewer: nina }), undefined);
    const { setup } = await res.json();
    expect(setup.bars).toContainEqual({ done: true, part: 'username' });
  });

  it('answers with every stamp made, the earlier ones too', async () => {
    await stamp({ usernameChosen: true });
    expect(await (await stamp({ seen: true })).json()).toEqual({
      dismissed: false,
      usernameChosen: true,
      welcomeSeen: true,
    });
  });

  // Finish setting up opens the welcome, which stamps it seen: an older
  // member's own handle must stay a chosen one
  it('keeps an older member’s username step done once the welcome is seen', async () => {
    const settings = settingsOf(nina);
    if (settings) {
      settings.user = { ...settings.user, createdAt: LEGACY };
    }
    const usernameBar = async () =>
      (
        await (
          await GET(appRequest('/welcome', { viewer: nina }), undefined)
        ).json()
      ).setup.bars.find(
        ({ part }: Readonly<{ part: string }>) => part === 'username',
      );
    expect(await usernameBar()).toEqual({ done: true, part: 'username' });
    expect((await stamp({ seen: true })).status).toBe(200);
    expect(await usernameBar()).toEqual({ done: true, part: 'username' });
  });

  it('refuses a stamp it doesn’t know', async () => {
    expect((await stamp({ seen: false })).status).toBe(400);
    expect((await stamp({ welcomeSeenAt: 1 })).status).toBe(400);
  });
});
