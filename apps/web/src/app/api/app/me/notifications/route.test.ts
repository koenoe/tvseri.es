import type { AppNotifications } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it } from 'vitest';

import { appRequest } from '../../_lib/testing/appCall';
import { expectContract } from '../../_lib/testing/contract';
import '../../_lib/testing/stubbedDoor';

// after `appCall`: the fixtures' image URLs are fixed when first evaluated
const [{ VIEWERS }, { ownerOfPhone, resetNotifications }] = await Promise.all([
  import('../../../../../../e2e/stub-api/fixtures/show/store.ts'),
  import('../../../../../../e2e/stub-api/fixtures/settings-notifications.ts'),
]);

const [{ GET }, { PUT: choose }, { PUT: register }, { POST: remove }] =
  await Promise.all([
    import('./route'),
    import('./[kind]/route'),
    import('../devices/route'),
    import('../devices/remove/route'),
  ]);

const PHONE = {
  environment: 'production',
  timeZone: 'Europe/London',
  token: 'a1'.repeat(32),
};

beforeEach(() => {
  resetNotifications();
});

const page = async (viewer: string): Promise<AppNotifications> => {
  const res = await GET(appRequest('/me/notifications', { viewer }), undefined);
  expect(res.status).toBe(200);
  return res.json();
};

const send = (path: string, method: string, body: unknown, viewer?: string) =>
  appRequest(path, {
    body: JSON.stringify(body),
    method,
    viewer: viewer ?? VIEWERS.alex.id,
  });

const setKind = (kind: string, body: unknown) =>
  choose(send(`/me/notifications/${kind}`, 'PUT', body), {
    params: Promise.resolve({ kind }),
  });

describe('GET /api/app/me/notifications', () => {
  it('says what each row would tell them next, its day left to the app', async () => {
    const body = await page(VIEWERS.alex.id);
    expect(
      body.rows.map(({ line, lineAt, on, title }) => [
        title,
        line,
        lineAt?.style,
        on,
      ]),
    ).toEqual([
      ['Stopped syncs', 'All 3 are running', undefined, true],
      ['New seasons', 'All of Tulsa King', 'on-day', true],
      ['New episodes', 'The Pitt', 'on-day', true],
      ['Finished series', 'Severance, one\u00a0to\u00a0go', undefined, true],
      ['New followers', '@juno', 'on-day', true],
    ]);
    await expectContract('notifications', 'member', body);
  });

  it('shows what stopped, and series of their own where nothing is dated', async () => {
    const body = await page(VIEWERS.mira.id);
    expect(body.rows.map(({ line }) => line)).toEqual([
      '2 have stopped',
      'Nothing coming up',
      'Nothing coming up',
      'The Bear, 9\u00a0to\u00a0go',
      '@marathonwatcher-2026',
    ]);
    expect(
      body.rows.map(({ picture }) =>
        'image' in picture ? picture.image.split('/').at(-1) : null,
      ),
    ).toEqual([null, 'st_p_slow.jpg', 'st_b_slow.jpg', null, null]);
    await expectContract('notifications', 'stopped', body);
  });

  it('has a line and a popular picture on every row of a new member', async () => {
    const body = await page(VIEWERS.nina.id);
    expect(body.rows.map(({ line }) => line)).toEqual([
      'Nothing connected\u00a0yet',
      'Nothing coming up',
      'Nothing coming up',
      'None in progress',
      'None yet',
    ]);
    const [syncs, seasons, episodes, finished] = body.rows.map(
      ({ picture }) => picture,
    );
    expect(syncs).toMatchObject({
      logos: [{ name: 'Netflix' }, { name: 'Prime Video' }],
      state: 'none',
    });
    expect(seasons).toMatchObject({
      ahead: false,
      image: expect.stringContaining('/w300_and_h450_bestv2/'),
    });
    expect(episodes).toMatchObject({
      code: null,
      image: expect.stringContaining('/w1920_and_h1080_multi_faces/'),
    });
    expect(finished).toMatchObject({
      behind: [{ seen: false }, { seen: false }],
      next: null,
    });
    await expectContract('notifications', 'nothing-ahead', body);
  });

  it('is the member’s alone', async () => {
    const res = await GET(
      appRequest('/me/notifications', { viewer: null }),
      undefined,
    );
    expect(res.status).toBe(401);
  });
});

describe('PUT /api/app/me/notifications/[kind]', () => {
  it('stops one kind and starts it again', async () => {
    const res = await setKind('followers', { on: false });
    expect(res.status).toBe(200);
    await expectContract('notifications-saved', 'saved', await res.json());
    const offOf = async () =>
      (await page(VIEWERS.alex.id)).rows
        .filter(({ on }) => !on)
        .map(({ id }) => id);
    expect(await offOf()).toEqual(['followers']);
    await setKind('followers', { on: true });
    expect(await offOf()).toEqual([]);
  });

  it('refuses a kind there isn’t and a choice that isn’t one', async () => {
    expect((await setKind('trending', { on: false })).status).toBe(404);
    expect((await setKind('followers', { on: 'no' })).status).toBe(400);
  });
});

describe('PUT /api/app/me/devices and POST …/remove', () => {
  it('keeps the phone until it signs out', async () => {
    const added = await register(send('/me/devices', 'PUT', PHONE), undefined);
    expect(added.status).toBe(200);
    expect(ownerOfPhone(PHONE.token)).toBe(VIEWERS.alex.id);
    const { token } = PHONE;
    const removed = await remove(
      send('/me/devices/remove', 'POST', { token }),
      undefined,
    );
    expect(removed.status).toBe(200);
    expect(ownerOfPhone(token)).toBeUndefined();
  });

  it('refuses what can’t be a phone’s token', async () => {
    const res = await register(
      send('/me/devices', 'PUT', { ...PHONE, token: 'nope' }),
      undefined,
    );
    expect(res.status).toBe(400);
  });
});
