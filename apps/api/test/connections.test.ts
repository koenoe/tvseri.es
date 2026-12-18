import { CONNECTION_SERVICES, type ConnectionStatus } from '@tvseri.es/schemas';
import { fakeKms } from '@tvseri.es/utils/fakeKms';

import { decryptSecret, encryptSecret } from '@tvseri.es/utils/sealedSecret';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getConnection } from '@/lib/db/connections';
import { consumeLinkCode, mintLinkCode } from '@/lib/db/connections/linkCode';
import { db } from './db';
import { ACCESS_TOKEN, fakeDisney } from './fakeDisney';
import { fakeHbo, hboJar } from './fakeHbo';
import { fakeParamount, paramountJar } from './fakeParamount';
import { request } from './request';
import { OTHER_USER_ID, seedUser, USER_ID } from './seed';

// A link read paces its next request like a person (1.5 to 4 s): in real
// time here, against the link's real 11 s budget, as the sync tests don't
vi.mock('@/lib/connections/pace', async (original) => ({
  ...(await original<typeof import('@/lib/connections/pace')>()),
  createPacer: () => async () => {},
}));

const fetchMock = vi.fn();
let encrypted: ReturnType<typeof fakeKms> = [];

const NETFLIX_ID: Readonly<Record<string, unknown>> = {
  domain: '.netflix.com',
  expiresDate: null,
  httpOnly: true,
  name: 'NetflixId',
  path: '/',
  sameSite: 'lax',
  secure: true,
  value: 'session-value',
};

const BROWSE_HTML =
  '<script>window.netflix = {"BUILD_IDENTIFIER":"6.0031.111.01","guid":"TESTPROFILEGUID0000000000A"};</script>';

const ACTIVITY = {
  jsonGraph: {
    aui: {
      viewingActivity: {
        value: {
          profileInfo: { profileName: 'Alex' },
          vhSize: 2542,
          viewedItems: [
            {
              date: 1763000000000,
              episodeTitle: 'Alpha and Omega',
              movieID: 80_100_172,
              seasonDescriptor: 'Season 3',
              series: 80_100_172,
              seriesTitle: 'Dark',
              title: 'Alpha and Omega',
            },
          ],
        },
      },
    },
  },
};

const browseOk = () =>
  fetchMock.mockImplementationOnce(
    async () => new Response(BROWSE_HTML, { status: 200 }),
  );
const activityOk = () =>
  fetchMock.mockImplementationOnce(async () =>
    Response.json(ACTIVITY, { status: 200 }),
  );

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  encrypted = fakeKms();
  return seedUser();
});

describe('POST /me/connections/link-code', () => {
  it('mints a five-minute, viewer-bound code', async () => {
    const response = await request('/me/connections/link-code', {
      as: USER_ID,
      body: { service: 'netflix' },
      method: 'POST',
    });
    expect(response.status).toBe(201);
    const body = (await response.json()) as { code: string; expiresAt: number };
    expect(body.code).toMatch(/^\d{4}$/);
    expect(body.expiresAt).toBeGreaterThan(Date.now() + 4 * 60_000);
    const codeItems = db
      .dump('Connections')
      .filter((item) => item.pk === `CODE#${body.code}`) as Array<{
      userId: string;
    }>;
    expect(codeItems[0]?.userId).toBe(USER_ID);
  });

  it('refuses an anonymous caller', async () => {
    const response = await request('/me/connections/link-code', {
      body: { service: 'netflix' },
      method: 'POST',
    });
    expect(response.status).toBe(401);
  });

  // Only a manual-sync service's Sync now links and syncs in one go
  it('mints a code that also runs the sync for a manual-sync service only', async () => {
    const sync = { since: null };
    const disney = await request('/me/connections/link-code', {
      as: USER_ID,
      body: { service: 'disney', sync },
      method: 'POST',
    });
    expect(disney.status).toBe(201);
    const netflix = await request('/me/connections/link-code', {
      as: USER_ID,
      body: { service: 'netflix', sync },
      method: 'POST',
    });
    expect(netflix.status).toBe(400);
  });

  it('needs the service the code is for', async () => {
    for (const body of [undefined, {}, { service: 'hulu' }]) {
      const response = await request('/me/connections/link-code', {
        as: USER_ID,
        body,
        method: 'POST',
      });
      expect(response.status, JSON.stringify(body)).toBe(400);
    }
  });
});

describe('a code is bound to its service', () => {
  it('refuses a code minted for another service, as a bad code, and leaves it unspent', async () => {
    const { code } = await mintLinkCode(USER_ID, 'bbc');
    const response = await request('/connections/netflix/link', {
      body: { code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      reason: 'bad-code',
    });
    expect(fetchMock).not.toHaveBeenCalled();
    await expect(consumeLinkCode(code, 'bbc', USER_ID)).resolves.toMatchObject({
      userId: USER_ID,
    });
  });
});

describe('failed link attempts', () => {
  const guess = (code: string, address?: string) =>
    request('/connections/netflix/link', {
      body: { address, code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });

  const failureCounters = () =>
    db
      .dump('Connections')
      .filter((item) => String(item.pk).startsWith('LINKFAIL#'));

  /** A code nobody holds: the one after a live code, wrapped */
  const wrongCode = (live: string) =>
    String((Number(live) + 1) % 10_000).padStart(4, '0');

  it('stops an address after 10 failures in the hour, without spending a good code', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    for (let attempt = 0; attempt < 10; attempt += 1) {
      expect((await guess(wrongCode(code), '203.0.113.7')).status).toBe(404);
    }
    const limited = await guess(code, '203.0.113.7');
    expect(limited.status).toBe(429);
    await expect(limited.json()).resolves.toEqual({
      ok: false,
      reason: 'rate-limited',
    });
    expect(fetchMock).not.toHaveBeenCalled();

    // Another address isn't held back, and the code still works
    browseOk();
    activityOk();
    expect((await guess(code, '198.51.100.2')).status).toBe(201);
  });

  it('stops everyone after 100 failures in the hour', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    for (let attempt = 0; attempt < 100; attempt += 1) {
      await guess(wrongCode(code), `10.0.${Math.floor(attempt / 10)}.1`);
    }
    expect((await guess(code, '192.0.2.44')).status).toBe(429);
    expect((await guess(code)).status).toBe(429);
    await expect(
      consumeLinkCode(code, 'netflix', USER_ID),
    ).resolves.toMatchObject({
      userId: USER_ID,
    });
  });

  it('holds the limit under a parallel burst: no more than 10 codes tried', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    const statuses = await Promise.all(
      Array.from(
        { length: 20 },
        async () => (await guess(wrongCode(code), '203.0.113.7')).status,
      ),
    );
    expect(statuses.filter((status) => status === 404)).toHaveLength(10);
    expect(statuses.filter((status) => status === 429)).toHaveLength(10);
    expect(
      failureCounters()
        .map((item) => item.n)
        .sort(),
    ).toEqual([10, 10]);
  });

  it('gives the address its slot back when the global limit refuses', async () => {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      await guess('0000');
    }
    expect((await guess('0000', '192.0.2.44')).status).toBe(429);
    const address = failureCounters().filter((item) =>
      String(item.pk).startsWith('LINKFAIL#ADDR#'),
    );
    expect(address).toEqual([expect.objectContaining({ n: 0 })]);
  });

  it('limits an IPv6 /48 as one address, whichever /64 in it guesses', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await guess(wrongCode(code), `2001:db8:0:${attempt + 1}::1`);
    }
    expect((await guess(code, '2001:db8:0:ffff::1')).status).toBe(429);
    expect((await guess(wrongCode(code), '2001:db8:1::1')).status).toBe(404);
  });

  it('limits an IPv4-mapped address as its IPv4 address', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await guess(wrongCode(code), '203.0.113.7');
    }
    expect((await guess(code, '::ffff:203.0.113.7')).status).toBe(429);
  });

  it('counts a failure without an address globally only', async () => {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      expect((await guess('0000')).status).toBe(404);
    }
    const counters = db
      .dump('Connections')
      .filter((item) => String(item.pk).startsWith('LINKFAIL#'));
    expect(counters).toEqual([
      expect.objectContaining({ n: 12, ttl: expect.any(Number) }),
    ]);
  });

  it('does not count a code that links', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    browseOk();
    activityOk();
    expect((await guess(code, '203.0.113.9')).status).toBe(201);
    expect(failureCounters().map((item) => item.n)).toEqual([0, 0]);
  });
});

describe('POST /connections/:service/link/check', () => {
  const check = (code: string, address?: string, service = 'netflix') =>
    request(`/connections/${service}/link/check`, {
      body: { address, code },
      method: 'POST',
    });

  const wrongCode = (live: string) =>
    String((Number(live) + 1) % 10_000).padStart(4, '0');

  const failureCounters = () =>
    db
      .dump('Connections')
      .filter((item) => String(item.pk).startsWith('LINKFAIL#'));

  it('names the account a live code links to', async () => {
    seedUser({ username: 'jemoeder' });
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    const response = await check(code, '203.0.113.7');
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      username: 'jemoeder',
    });
  });

  it('spends nothing and counts nothing for a right code', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    expect((await check(code, '203.0.113.7')).status).toBe(200);
    expect((await check(code, '203.0.113.7')).status).toBe(200);
    expect(failureCounters().map((item) => item.n)).toEqual([0, 0]);
    expect(fetchMock).not.toHaveBeenCalled();
    await expect(
      consumeLinkCode(code, 'netflix', USER_ID),
    ).resolves.toMatchObject({
      userId: USER_ID,
    });
  });

  it('counts a wrong code as a failed link attempt', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    const response = await check(wrongCode(code), '203.0.113.7');
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      reason: 'bad-code',
    });
    expect(failureCounters()).toEqual([
      expect.objectContaining({ n: 1 }),
      expect.objectContaining({ n: 1 }),
    ]);
  });

  it('holds the limit under a parallel burst', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    const statuses = await Promise.all(
      Array.from(
        { length: 20 },
        async () => (await check(wrongCode(code), '203.0.113.7')).status,
      ),
    );
    expect(statuses.filter((status) => status === 404)).toHaveLength(10);
    expect(statuses.filter((status) => status === 429)).toHaveLength(10);
  });

  it('shares the link’s limit: refused before any code is checked', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    for (let attempt = 0; attempt < 10; attempt += 1) {
      expect((await check(wrongCode(code), '203.0.113.7')).status).toBe(404);
    }
    const limited = await check(code, '203.0.113.7');
    expect(limited.status).toBe(429);
    await expect(limited.json()).resolves.toEqual({
      ok: false,
      reason: 'rate-limited',
    });
    // The link from that address is held back too
    const link = await request('/connections/netflix/link', {
      body: { address: '203.0.113.7', code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });
    expect(link.status).toBe(429);
    await expect(
      consumeLinkCode(code, 'netflix', USER_ID),
    ).resolves.toMatchObject({
      userId: USER_ID,
    });
  });

  it('refuses a code minted for another service, as a bad code', async () => {
    const { code } = await mintLinkCode(USER_ID, 'bbc');
    const response = await check(code, '203.0.113.7', 'netflix');
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      reason: 'bad-code',
    });
    expect((await check(code, '203.0.113.7', 'bbc')).status).toBe(200);
  });

  it('refuses an expired code', async () => {
    const { code } = await mintLinkCode(
      USER_ID,
      'netflix',
      Date.now() - 6 * 60_000,
    );
    expect((await check(code)).status).toBe(404);
  });

  it('is a 404 for a service it can’t connect, and a 400 for a malformed code', async () => {
    expect((await check('1234', undefined, 'hulu')).status).toBe(404);
    expect((await check('12a4')).status).toBe(400);
  });
});

describe('POST /connections/netflix/link', () => {
  it('reads as the linking browser and keeps its user agent for the syncs', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    browseOk();
    activityOk();
    const userAgent = 'Mozilla/5.0 (Macintosh) Chrome/999.0.0.0 Safari/537.36';

    const response = await request('/connections/netflix/link', {
      body: { code, cookies: [NETFLIX_ID], userAgent },
      method: 'POST',
    });
    expect(response.status).toBe(201);
    const calls = fetchMock.mock.calls as unknown as Array<
      [string, { headers: Headers }]
    >;
    expect(calls.at(-1)?.[1]?.headers.get('user-agent')).toBe(userAgent);
    expect((await getConnection(USER_ID, 'netflix'))?.userAgent).toBe(
      userAgent,
    );
  });

  it('stores a code’s link as the extension’s', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    browseOk();
    activityOk();
    const response = await request('/connections/netflix/link', {
      body: { code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });
    expect(response.status).toBe(201);
    expect((await getConnection(USER_ID, 'netflix'))?.via).toBe('extension');
  });

  // Owner rule 16 Dec: connected means Finish setting up is hidden for good
  it('keeps Finish setting up closed after the service is disconnected', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    browseOk();
    activityOk();
    const linked = await request('/connections/netflix/link', {
      body: { code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });
    expect(linked.status).toBe(201);
    const disconnected = await request('/me/connections/netflix', {
      as: USER_ID,
      method: 'DELETE',
    });
    expect(disconnected.status).toBe(204);
    const setup = await request('/me/setup', { as: USER_ID });
    await expect(setup.json()).resolves.toMatchObject({
      hidden: true,
      parts: { history: true },
    });
  });

  const servicesOf = () =>
    (
      db.dump('Users').find((item) => item.id === USER_ID)?.watchProviders as
        | Array<{ id: number; name: string }>
        | undefined
    )?.map((provider) => provider.name);

  it('adds the service to the end of Your services, once', async () => {
    seedUser({
      watchProviders: [
        { id: 350, logo: '', logoPath: '/apple.jpg', name: 'Apple TV+' },
      ],
    });
    for (const _ of [1, 2]) {
      const { code } = await mintLinkCode(USER_ID, 'netflix');
      browseOk();
      activityOk();
      const response = await request('/connections/netflix/link', {
        body: { code, cookies: [NETFLIX_ID] },
        method: 'POST',
      });
      expect(response.status).toBe(201);
    }
    expect(servicesOf()).toEqual(['Apple TV+', 'Netflix']);
  });

  it('leaves Your services alone when the service is in it already', async () => {
    seedUser({
      watchProviders: [
        { id: 8, logo: '', logoPath: '/n.jpg', name: 'Netflix' },
        { id: 350, logo: '', logoPath: '/apple.jpg', name: 'Apple TV+' },
      ],
    });
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    browseOk();
    activityOk();
    const response = await request('/connections/netflix/link', {
      body: { code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });
    expect(response.status).toBe(201);
    expect(servicesOf()).toEqual(['Netflix', 'Apple TV+']);
  });

  it('test-reads, then burns the code and stores the session encrypted', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    browseOk();
    activityOk();

    const response = await request('/connections/netflix/link', {
      body: { code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });
    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      profile: 'Alex',
    });

    // The read asked Netflix with the session's cookie header
    const calls = fetchMock.mock.calls as unknown as Array<
      [string, { headers: Headers }]
    >;
    const browse = calls.find(
      ([url]) => url === 'https://www.netflix.com/browse',
    );
    expect(browse?.[1]?.headers.get('cookie')).toBe('NetflixId=session-value');

    // The stored secret is the jar, encrypted for exactly this user+service
    expect(encrypted[0]?.context).toEqual({
      service: 'netflix',
      userId: USER_ID,
    });
    const storedItems = db
      .dump('Connections')
      .filter((item) => item.pk === `USER#${USER_ID}`) as Array<{
      profileName: string;
      secret: string;
      via: string;
    }>;
    expect(storedItems).toHaveLength(1);
    const stored = storedItems[0]!;
    expect(stored).toMatchObject({
      profileName: 'Alex',
      via: 'extension',
    });
    // The secret is sealed: no cookie value in the clear, and it opens
    // back into the jar for this user and service only
    expect(stored.secret).toMatch(/^v1\./);
    expect(stored.secret).not.toContain('session-value');
    expect(
      JSON.parse(await decryptSecret(USER_ID, 'netflix', stored.secret)),
    ).toEqual([NETFLIX_ID]);

    await expect(consumeLinkCode(code, 'netflix', USER_ID)).resolves.toBeNull();
  });

  it('refuses an unknown code, and a code only links once', async () => {
    const unknown = await request('/connections/netflix/link', {
      body: { code: '0000', cookies: [NETFLIX_ID] },
      method: 'POST',
    });
    expect(unknown.status).toBe(404);

    const { code } = await mintLinkCode(USER_ID, 'netflix');
    browseOk();
    activityOk();
    const first = await request('/connections/netflix/link', {
      body: { code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });
    expect(first.status).toBe(201);

    // Spent, even with a good jar
    browseOk();
    activityOk();
    const second = await request('/connections/netflix/link', {
      body: { code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });
    expect(second.status).toBe(404);
  });

  it('says signed-out for a jar without a NetflixId, storing nothing', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    const response = await request('/connections/netflix/link', {
      body: {
        code,
        cookies: [{ ...NETFLIX_ID, name: 'OptanonConsent' }],
      },
      method: 'POST',
    });
    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      reason: 'signed-out',
    });
    expect(fetchMock).not.toHaveBeenCalled();
    // No session stored (the unspent code's pointer stays)
    expect(await getConnection(USER_ID, 'netflix')).toBeNull();
  });

  // The code is spent only once the session proved good: "sign in, then
  // try again" works with the same code
  it('leaves the code usable after a signed-out read, for a second try that links', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    const signedOut = await request('/connections/netflix/link', {
      body: { code, cookies: [{ ...NETFLIX_ID, name: 'OptanonConsent' }] },
      method: 'POST',
    });
    expect(signedOut.status).toBe(422);

    browseOk();
    activityOk();
    const again = await request('/connections/netflix/link', {
      body: { code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });
    expect(again.status).toBe(201);
    await expect(consumeLinkCode(code, 'netflix', USER_ID)).resolves.toBeNull();
  });

  /** Netflix answering every read, however many run at once */
  const netflixAnswers = () =>
    fetchMock.mockImplementation(async (url: string) =>
      url === 'https://www.netflix.com/browse'
        ? new Response(BROWSE_HTML, { status: 200 })
        : Response.json(ACTIVITY, { status: 200 }),
    );

  it('links once when two links race with one code', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    netflixAnswers();
    const link = () =>
      request('/connections/netflix/link', {
        body: { code, cookies: [NETFLIX_ID] },
        method: 'POST',
      });
    const statuses = await Promise.all([link(), link()]);
    expect(statuses.map((response) => response.status).sort()).toEqual([
      201, 404,
    ]);
    expect(encrypted).toHaveLength(1);
  });

  // The read budget's timer must not outlive a fast read: it would stay
  // pending on the warm Lambda for the rest of the budget
  it('leaves no budget timer pending after a fast read', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    netflixAnswers();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const response = await request('/connections/netflix/link', {
        body: { code, cookies: [NETFLIX_ID] },
        method: 'POST',
      });
      expect(response.status).toBe(201);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('answers a read that outlasts its budget as failed', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    fetchMock.mockImplementation(() => new Promise<Response>(() => {}));
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const pending = request('/connections/netflix/link', {
        body: { code, cookies: [NETFLIX_ID] },
        method: 'POST',
      });
      await vi.advanceTimersByTimeAsync(11_000);
      const response = await pending;
      expect(response.status).toBe(422);
      await expect(response.json()).resolves.toEqual({
        ok: false,
        reason: 'test-read-failed',
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('stores nothing when the code expires during the read', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      fetchMock.mockImplementation(async (url: string) => {
        vi.setSystemTime(Date.now() + 6 * 60_000);
        return url === 'https://www.netflix.com/browse'
          ? new Response(BROWSE_HTML, { status: 200 })
          : Response.json(ACTIVITY, { status: 200 });
      });
      const response = await request('/connections/netflix/link', {
        body: { code, cookies: [NETFLIX_ID] },
        method: 'POST',
      });
      expect(response.status).toBe(404);
      await expect(response.json()).resolves.toEqual({
        ok: false,
        reason: 'bad-code',
      });
      expect(await getConnection(USER_ID, 'netflix')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  // The 4-digit code was revoked and handed to someone else meanwhile: the
  // session links to neither account
  it('stores nothing when the code changed hands during the read', async () => {
    const OTHER = '01OTHERUSER0000000000000000';
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    const codeItem = db
      .dump('Connections')
      .find((item) => item.pk === `CODE#${code}`);
    fetchMock.mockImplementation(async (url: string) => {
      db.seed('Connections', [{ ...codeItem!, userId: OTHER }]);
      return url === 'https://www.netflix.com/browse'
        ? new Response(BROWSE_HTML, { status: 200 })
        : Response.json(ACTIVITY, { status: 200 });
    });
    const response = await request('/connections/netflix/link', {
      body: { code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });
    expect(response.status).toBe(404);
    expect(encrypted).toEqual([]);
    await expect(
      consumeLinkCode(code, 'netflix', OTHER),
    ).resolves.toMatchObject({
      userId: OTHER,
    });
  });

  it('refuses a read Netflix does not answer in the page’s own shape', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    fetchMock.mockImplementation(
      async () => new Response('nope', { status: 200 }),
    );

    const response = await request('/connections/netflix/link', {
      body: { code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });
    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      reason: 'test-read-failed',
    });
    // No session stored (the unspent code's pointer stays)
    expect(await getConnection(USER_ID, 'netflix')).toBeNull();
  });

  // The member only sees "didn't answer the check": the log says which way
  it('logs why a test read failed: the service and the reason, nothing of the session', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    fetchMock.mockImplementation(
      async () => new Response('nope', { status: 200 }),
    );

    await request('/connections/netflix/link', {
      body: { code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });
    const lines = warn.mock.calls.map((call) => call.join(' '));
    expect(lines).toContain('[LINK] netflix: the test read failed (changed)');
    expect(lines.join(' ')).not.toContain(NETFLIX_ID.value);
  });
});

// The app is signed in to tvseri.es, so it needs no code: the member's own
// token says whose link it is, and the same one proving read decides
describe('POST /me/connections/netflix/link (the app, by the member’s token)', () => {
  const userAgent =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15';
  const link = (as: string | undefined, cookies = [NETFLIX_ID]) =>
    request('/me/connections/netflix/link', {
      as,
      body: { cookies, userAgent },
      method: 'POST',
    });

  it('test-reads, then stores the session encrypted for the token’s member alone, as the app’s', async () => {
    seedUser({ id: OTHER_USER_ID });
    browseOk();
    activityOk();

    const response = await link(USER_ID);

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      profile: 'Alex',
    });
    const stored = await getConnection(USER_ID, 'netflix');
    expect(stored).toMatchObject({ userAgent, via: 'app' });
    expect(stored?.secret).not.toContain('session-value');
    expect(encrypted).toHaveLength(1);
    expect(await getConnection(OTHER_USER_ID, 'netflix')).toBeNull();
  });

  // The app links cookie services only: a manual-sync service (Disney+)
  // links through the extension's code, which also asks its Sync now
  it('refuses a manual-sync service and a storage body, reading nothing', async () => {
    const disney = await request('/me/connections/disney/link', {
      as: USER_ID,
      body: { cookies: [], userAgent },
      method: 'POST',
    });
    const storage = await request('/me/connections/netflix/link', {
      as: USER_ID,
      body: { cookies: [NETFLIX_ID], storage: { kind: 'x' }, userAgent },
      method: 'POST',
    });

    expect(disney.status).toBe(404);
    expect(storage.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses a request without a valid token, reading nothing and storing nothing', async () => {
    const anonymous = await link(undefined);
    const forged = await request('/me/connections/netflix/link', {
      body: { cookies: [NETFLIX_ID], userAgent },
      headers: { Authorization: 'Bearer not-a-token' },
      method: 'POST',
    });

    expect(anonymous.status).toBe(401);
    expect(forged.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await getConnection(USER_ID, 'netflix')).toBeNull();
  });

  it('says signed-out for a jar without the session, storing nothing', async () => {
    const response = await link(USER_ID, [
      { ...NETFLIX_ID, name: 'OptanonConsent' },
    ]);

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      reason: 'signed-out',
    });
    expect(await getConnection(USER_ID, 'netflix')).toBeNull();
  });

  it('stops a member after 10 failed links in the hour; a link that works never counts, and others are not held back', async () => {
    seedUser({ id: OTHER_USER_ID });
    browseOk();
    activityOk();
    expect((await link(USER_ID)).status).toBe(201);
    const signedOut = [{ ...NETFLIX_ID, name: 'OptanonConsent' }];
    for (let attempt = 0; attempt < 10; attempt += 1) {
      expect((await link(USER_ID, signedOut)).status).toBe(422);
    }

    const limited = await link(USER_ID);

    expect(limited.status).toBe(429);
    await expect(limited.json()).resolves.toEqual({
      ok: false,
      reason: 'rate-limited',
    });
    expect((await link(OTHER_USER_ID, signedOut)).status).toBe(422);
  });
});

describe('linking BBC iPlayer, Prime Video, HBO Max, Disney+ and Paramount+', () => {
  const jarOn = (domain: string) => [
    { ...NETFLIX_ID, domain, name: 'session' },
  ];
  const CASES = [
    {
      answer: () =>
        fetchMock.mockImplementation(async (url: string) => {
          // The activity service's client key comes from a BBC page's
          // bundle (an invented one here)
          if (url === 'https://www.bbc.co.uk/food') {
            return new Response(
              '<script src="https://static.files.bbci.co.uk/core/bundle-website.abc.js"></script>',
            );
          }
          if (url.includes('/core/bundle-website.')) {
            return new Response(
              'const i={test:"FakeTest12345",live:"FakeKey123abc"};l({apiKey:i[p],activityType:r})',
            );
          }
          return url.includes('activity.api.bbc.co.uk')
            ? Response.json({
                items: [
                  {
                    action: 'ended',
                    actionContext: 'urn:bbc:tv:version_offset:p0aaa#10',
                    created: '2026-11-01T18:34:23Z',
                    resourceId: 'm0020aaa',
                  },
                ],
                total: 1,
              })
            : Response.json({ episodes: [] });
        }),
      jar: jarOn('.bbc.co.uk'),
      service: 'bbc',
      total: 1,
    },
    {
      answer: () =>
        fetchMock.mockImplementation(async () =>
          Response.json({
            widgets: [{ content: { content: { titles: [] } } }],
          }),
        ),
      jar: jarOn('.primevideo.com'),
      service: 'prime',
      total: null,
    },
    {
      answer: () => fetchMock.mockImplementation(fakeHbo().fetch),
      jar: hboJar(),
      service: 'hbomax',
      total: null,
    },
    // The sign-in from the site's storage, the jar empty
    {
      answer: () => fetchMock.mockImplementation(fakeDisney().fetch),
      jar: [],
      service: 'disney',
      storage: {
        accessToken: ACCESS_TOKEN,
        country: 'GB',
        kids: false,
        profileId: 'profile-alex',
      },
      total: null,
    },
    {
      answer: () => fetchMock.mockImplementation(fakeParamount().fetch),
      jar: paramountJar(),
      service: 'paramount',
      total: null,
    },
  ] as const;

  for (const { answer, jar, service, total, ...rest } of CASES) {
    it(`${service}: test-reads, stores the session for that service, and only its card reads connected`, async () => {
      const { code } = await mintLinkCode(USER_ID, service);
      answer();
      const response = await request(`/connections/${service}/link`, {
        body: { code, cookies: jar, ...rest },
        method: 'POST',
      });
      expect(response.status).toBe(201);
      expect(encrypted[0]?.context).toEqual({ service, userId: USER_ID });

      const card = await request(`/me/connections/${service}`, {
        as: USER_ID,
      });
      await expect(card.json()).resolves.toMatchObject({
        connected: true,
        total,
      });
      const netflix = await request('/me/connections/netflix', {
        as: USER_ID,
      });
      await expect(netflix.json()).resolves.toMatchObject({
        connected: false,
      });
    });
  }
});

describe('every service’s routes', () => {
  for (const service of CONNECTION_SERVICES) {
    it(`${service}: the card, its review list and Disconnect each reach their own route`, async () => {
      const card = await request(`/me/connections/${service}`, {
        as: USER_ID,
      });
      await expect(card.json()).resolves.toMatchObject({ connected: false });
      const review = await request(`/me/connections/${service}/unresolved`, {
        as: USER_ID,
      });
      await expect(review.json()).resolves.toEqual({
        items: [],
        nextCursor: null,
      });
      const disconnect = await request(`/me/connections/${service}`, {
        as: USER_ID,
        method: 'DELETE',
      });
      expect(disconnect.ok).toBe(true);
    });
  }
});

describe('GET /me/connections/netflix', () => {
  it('says not connected before a link', async () => {
    const response = await request('/me/connections/netflix', {
      as: USER_ID,
    });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      connected: false,
      lastSyncedAt: null,
      latest: null,
      linkedAt: null,
      profileName: null,
      recent: [],
      resumeFrom: null,
      status: null,
      sync: null,
      total: null,
      unresolvedCount: 0,
      week: [],
    });
  });

  it('carries the overview the card shows once linked', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    browseOk();
    activityOk();
    await request('/connections/netflix/link', {
      body: { code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });

    const response = await request('/me/connections/netflix', {
      as: USER_ID,
    });
    await expect(response.json()).resolves.toEqual({
      connected: true,
      lastSyncedAt: null,
      latest: {
        episodeTitle: 'Alpha and Omega',
        title: 'Dark',
        watchedAt: 1763000000000,
      },
      linkedAt: expect.any(Number),
      profileName: 'Alex',
      recent: [],
      resumeFrom: null,
      status: 'ok',
      sync: null,
      total: 2542,
      unresolvedCount: 0,
      week: [],
    });
  });
});

// A sync writes nothing for an episode already watched: the member's own mark
// is what names the series behind the service's words
describe('GET /me/connections/netflix, an episode you marked yourself', () => {
  const LATEST_AT = 1763000000000;
  const linkWith = async (
    mark: Readonly<{ episodeTitle: string; watchedAt: number }>,
  ) => {
    db.seed('Watched', [
      {
        ...mark,
        episodeNumber: 8,
        gsi2pk: `USER#${USER_ID}#WATCHED`,
        gsi2sk: mark.watchedAt,
        pk: `USER#${USER_ID}`,
        seasonNumber: 2,
        seriesId: 70523,
        sk: 'SERIES#70523#S002#E008',
        title: 'Dark',
        userId: USER_ID,
      },
    ]);
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    browseOk();
    activityOk();
    await request('/connections/netflix/link', {
      body: { code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });
    const response = await request('/me/connections/netflix', { as: USER_ID });
    return (await response.json()) as Pick<ConnectionStatus, 'latest'>;
  };

  it('carries the mark beside Netflix’s newest entry', async () => {
    const watchedAt = LATEST_AT - 3 * 60 * 60 * 1000;
    const { latest } = await linkWith({
      episodeTitle: 'Alpha and Omega',
      watchedAt,
    });
    expect(latest?.mark).toEqual({
      episodeNumber: 8,
      episodeTitle: 'Alpha and Omega',
      seasonNumber: 2,
      seriesId: 70523,
      title: 'Dark',
      watchedAt,
    });
  });

  it('never takes another episode', async () => {
    const { latest } = await linkWith({
      episodeTitle: 'An Endless Cycle',
      watchedAt: LATEST_AT,
    });
    expect(latest).not.toHaveProperty('mark');
  });

  it('never takes the same episode from another day', async () => {
    const { latest } = await linkWith({
      episodeTitle: 'Alpha and Omega',
      watchedAt: LATEST_AT - 3 * 24 * 60 * 60 * 1000,
    });
    expect(latest).not.toHaveProperty('mark');
  });
});

describe('GET /me/connections/:service, How far back', () => {
  it('carries the first sync’s day, null for Everything', async () => {
    db.seed('Connections', [
      {
        createdAt: Date.now() - 10_000,
        firstSince: null,
        lastSyncedAt: Date.now() - 5_000,
        latestEpisodeTitle: null,
        latestTitle: null,
        latestWatchedAt: null,
        pk: `USER#${USER_ID}`,
        profileId: 'default',
        profileName: null,
        secret: 'SEALED',
        service: 'bbc',
        sk: 'SERVICE#bbc',
        status: 'ok',
        total: 10,
        userAgent: null,
        userId: USER_ID,
        via: 'extension',
      },
    ]);
    const response = await request('/me/connections/bbc', { as: USER_ID });
    const body = (await response.json()) as { firstSince?: number | null };
    expect(body.firstSince).toBeNull();
  });
});

describe('DELETE /me/connections/netflix', () => {
  it('forgets the stored session, so the card reads not connected', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    browseOk();
    activityOk();
    await request('/connections/netflix/link', {
      body: { code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });

    const response = await request('/me/connections/netflix', {
      as: USER_ID,
      method: 'DELETE',
    });
    expect(response.status).toBe(204);
    expect(
      db.dump('Connections').some((item) => item.sk === 'SERVICE#netflix'),
    ).toBe(false);
  });

  it('keeps the review list and where the sync got to: only the session goes', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    browseOk();
    activityOk();
    await request('/connections/netflix/link', {
      body: { code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });
    const pk = `USER#${USER_ID}`;
    db.seed('Connections', [
      { kind: 'series-not-found', pk, sk: 'UNRESOLVED#netflix#1' },
      { dismissedAt: 1, pk, sk: 'CLOSED#netflix#3' },
      { open: 1, pk, sk: 'UNRESOLVEDCOUNT#netflix' },
    ]);

    await request('/me/connections/netflix', { as: USER_ID, method: 'DELETE' });
    const mine = db
      .dump('Connections')
      .filter((item) => item.pk === pk)
      .map((item) => item.sk)
      .sort();
    expect(mine).toEqual([
      'CLOSED#netflix#3',
      'RESUME#netflix',
      'UNRESOLVED#netflix#1',
      'UNRESOLVEDCOUNT#netflix',
    ]);
    const resume = db
      .dump('Connections')
      .find((item) => item.sk === 'RESUME#netflix');
    // Never the session: only the profile and, once synced, the position
    expect(resume).toEqual({
      pk,
      profileId: expect.any(String),
      sk: 'RESUME#netflix',
    });
  });

  it('refuses an anonymous caller', async () => {
    const response = await request('/me/connections/netflix', {
      method: 'DELETE',
    });
    expect(response.status).toBe(401);
  });
});

const linkCodeItems = () =>
  db.dump('Connections').filter((item) => String(item.pk).startsWith('CODE#'));

describe('one live link code per viewer', () => {
  it('a new code revokes the last one', async () => {
    const first = await mintLinkCode(USER_ID, 'netflix');
    const second = await mintLinkCode(USER_ID, 'netflix');
    expect(linkCodeItems().map((item) => item.pk)).toEqual([
      `CODE#${second.code}`,
    ]);
    // A live code is never handed out twice, so the two always differ
    expect(second.code).not.toBe(first.code);
    await expect(
      consumeLinkCode(first.code, 'netflix', USER_ID),
    ).resolves.toBeNull();
    await expect(
      consumeLinkCode(second.code, 'netflix', USER_ID),
    ).resolves.toMatchObject({ userId: USER_ID });
    // A used code takes its pointer with it
    expect(db.dump('Connections').some((item) => item.sk === 'LINKCODE')).toBe(
      false,
    );
  });

  it('an expired code never links', async () => {
    const minted = await mintLinkCode(
      USER_ID,
      'netflix',
      Date.now() - 10 * 60_000,
    );
    await expect(
      consumeLinkCode(minted.code, 'netflix', USER_ID),
    ).resolves.toBeNull();
  });
});

describe('DELETE /me/connections/link-code', () => {
  const cancel = (body?: unknown) =>
    request('/me/connections/link-code', {
      as: USER_ID,
      body,
      method: 'DELETE',
    });

  it('revokes the code it names at once', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    const response = await cancel({ code });
    expect(response.status).toBe(204);
    expect(db.dump('Connections')).toEqual([]);
    await expect(consumeLinkCode(code, 'netflix', USER_ID)).resolves.toBeNull();
  });

  // Minting for another service replaced the code: an old card's Cancel
  // mustn't kill the new card's live one
  it('leaves a newer code alone when cancelling one it replaced', async () => {
    const first = await mintLinkCode(USER_ID, 'netflix');
    const second = await mintLinkCode(USER_ID, 'bbc');
    expect((await cancel({ code: first.code })).status).toBe(204);
    await expect(
      consumeLinkCode(second.code, 'bbc', USER_ID),
    ).resolves.toMatchObject({
      userId: USER_ID,
    });
  });

  it('never revokes another viewer’s code', async () => {
    const { code } = await mintLinkCode(
      '01OTHERUSER0000000000000000',
      'netflix',
    );
    expect((await cancel({ code })).status).toBe(204);
    const other = '01OTHERUSER0000000000000000';
    await expect(
      consumeLinkCode(code, 'netflix', other),
    ).resolves.toMatchObject({ userId: other });
  });

  it('is a no-op without a live code', async () => {
    expect((await cancel({ code: '1234' })).status).toBe(204);
  });

  it('needs the code it cancels', async () => {
    for (const body of [undefined, {}, { code: '12a4' }]) {
      expect((await cancel(body)).status, JSON.stringify(body)).toBe(400);
    }
  });

  it('refuses an anonymous caller', async () => {
    const response = await request('/me/connections/link-code', {
      body: { code: '1234' },
      method: 'DELETE',
    });
    expect(response.status).toBe(401);
  });
});

describe('the link request', () => {
  it('refuses a jar past the cookie cap, or a cookie past its length cap', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    const tooMany = await request('/connections/netflix/link', {
      body: { code, cookies: Array.from({ length: 101 }, () => NETFLIX_ID) },
      method: 'POST',
    });
    expect(tooMany.status).toBe(400);
    const tooLong = await request('/connections/netflix/link', {
      body: { code, cookies: [{ ...NETFLIX_ID, value: 'x'.repeat(4097) }] },
      method: 'POST',
    });
    expect(tooLong.status).toBe(400);
    // Refused before the code was looked at: it still works
    await expect(
      consumeLinkCode(code, 'netflix', USER_ID),
    ).resolves.toMatchObject({
      userId: USER_ID,
    });
  });

  it('says signed-out when the viewing activity answers 401', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    browseOk();
    fetchMock.mockImplementationOnce(
      async () => new Response('', { status: 401 }),
    );
    const response = await request('/connections/netflix/link', {
      body: { code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });
    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      reason: 'signed-out',
    });
  });

  it('skips a newest entry without a date rather than dating it 1970', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    browseOk();
    const value = ACTIVITY.jsonGraph.aui.viewingActivity.value;
    fetchMock.mockImplementationOnce(async () =>
      Response.json({
        jsonGraph: {
          aui: {
            viewingActivity: {
              value: {
                ...value,
                viewedItems: [
                  { episodeTitle: 'Undated', movieID: 1, title: 'Dark' },
                  { date: 1762000000000, movieID: 2, title: 'Roma' },
                ],
              },
            },
          },
        },
      }),
    );
    await request('/connections/netflix/link', {
      body: { code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });
    const response = await request('/me/connections/netflix', {
      as: USER_ID,
    });
    const status = (await response.json()) as { latest: unknown };
    expect(status.latest).toEqual({
      episodeTitle: null,
      title: 'Roma',
      watchedAt: 1762000000000,
    });
  });
});

// A malformed link may still carry a session: its 400 says nothing back,
// and nothing of it is logged
describe('a link the validator refuses', () => {
  it('echoes and logs nothing of the body', async () => {
    const logs = (['log', 'warn', 'error'] as const).map((level) =>
      vi.spyOn(console, level).mockImplementation(() => {}),
    );
    const { code } = await mintLinkCode(USER_ID, 'disney');
    const secret = 'eyJsecret-access-token';
    for (const body of [
      { code, cookies: [], storage: { accessToken: secret } },
      { code: 'abcd', cookies: [{ ...NETFLIX_ID, value: secret }] },
    ]) {
      const response = await request('/connections/disney/link', {
        body,
        method: 'POST',
      });
      expect(response.status).toBe(400);
      expect(await response.text()).not.toContain(secret);
    }
    for (const log of logs) {
      expect(JSON.stringify(log.mock.calls)).not.toContain(secret);
    }
  });
});

describe('an unknown service', () => {
  it('is a 404 on every route, the code left unspent', async () => {
    const { code } = await mintLinkCode(USER_ID, 'netflix');
    const link = await request('/connections/hulu/link', {
      body: { code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });
    expect(link.status).toBe(404);
    for (const [method, path] of [
      ['GET', '/me/connections/hulu'],
      ['GET', '/me/connections/hulu/unresolved'],
      ['POST', '/me/connections/hulu/sync'],
      ['POST', '/me/connections/hulu/unresolved/dismiss'],
      ['POST', '/me/connections/hulu/unresolved/resolve'],
      ['DELETE', '/me/connections/hulu'],
    ] as const) {
      const response = await request(path, {
        as: USER_ID,
        body: method === 'POST' ? { keys: ['1'] } : undefined,
        method,
      });
      expect(response.status, `${method} ${path}`).toBe(404);
    }
    // The code still links the real service
    browseOk();
    activityOk();
    const real = await request('/connections/netflix/link', {
      body: { code, cookies: [NETFLIX_ID] },
      method: 'POST',
    });
    expect(real.status).toBe(201);
  });
});

describe('the stored secret', () => {
  it('seals a jar past KMS Encrypt’s 4 KB cap, and opens for its owner only', async () => {
    const jar = JSON.stringify(
      Array.from({ length: 20 }, (_, index) => ({
        ...NETFLIX_ID,
        name: `c${index}`,
        value: 'v'.repeat(400),
      })),
    );
    expect(jar.length).toBeGreaterThan(4096);
    const secret = await encryptSecret(USER_ID, 'netflix', jar);
    await expect(decryptSecret(USER_ID, 'netflix', secret)).resolves.toBe(jar);
    await expect(
      decryptSecret('01OTHERUSER0000000000000000', 'netflix', secret),
    ).rejects.toThrow();
  });

  it('refuses a tampered or malformed secret', async () => {
    const secret = await encryptSecret(USER_ID, 'netflix', 'jar');
    const parts = secret.split('.');
    const ciphertext = Buffer.from(parts[4]!, 'base64url');
    ciphertext[0] = (ciphertext[0] ?? 0) ^ 1;
    parts[4] = ciphertext.toString('base64url');
    await expect(
      decryptSecret(USER_ID, 'netflix', parts.join('.')),
    ).rejects.toThrow();
    await expect(decryptSecret(USER_ID, 'netflix', 'v0.a.b')).rejects.toThrow(
      'not a v1 secret',
    );
  });
});

describe('GET /me/connections', () => {
  it('returns an empty list when nothing is connected, and refuses anonymous requests', async () => {
    const anon = await request('/me/connections');
    expect(anon.status).toBe(401);

    const response = await request('/me/connections', { as: USER_ID });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      connections: [],
      notThisShow: {},
    });
  });

  it('counts each service’s remembered Not this series, linked or not', async () => {
    db.seed('Connections', [
      { pk: `USER#${USER_ID}`, seriesId: 1, sk: 'NOTMATCH#netflix#dark#1' },
      { pk: `USER#${USER_ID}`, seriesId: 2, sk: 'NOTMATCH#netflix#the bear#2' },
      { pk: `USER#${USER_ID}`, seriesId: 3, sk: 'NOTMATCH#bbc#line of duty#3' },
      { pk: `USER#${USER_ID}`, sk: 'NOTMATCH#unknown#x#4' },
      { pk: 'USER#someone-else', sk: 'NOTMATCH#prime#y#5' },
    ]);
    const response = await request('/me/connections', { as: USER_ID });
    await expect(response.json()).resolves.toEqual({
      connections: [],
      notThisShow: { bbc: 1, netflix: 2 },
    });
  });

  it('lists every connected service in CONNECTION_SERVICES order with sync state, stalled, nightly and review counts, without secret', async () => {
    const now = Date.now();
    db.seed('Connections', [
      {
        createdAt: now - 10_000,
        firstSince: now - 30 * 86_400_000,
        lastSyncedAt: now - 5_000,
        latestEpisodeTitle: null,
        latestTitle: null,
        latestWatchedAt: null,
        pk: `USER#${USER_ID}`,
        profileId: 'default',
        profileName: null,
        secret: 'TOP_SECRET_SEALED_SESSION',
        service: 'bbc',
        sk: 'SERVICE#bbc',
        status: 'ok',
        total: 10,
        userAgent: null,
        userId: USER_ID,
        via: 'extension',
      },
      {
        pk: `USER#${USER_ID}`,
        service: 'bbc',
        sk: 'SYNC#bbc',
        sync: {
          error: 'failed',
          films: 0,
          finishedAt: now - 1_000,
          heartbeatAt: now - 1_000,
          newest: null,
          nightly: true,
          notThisShow: 0,
          page: 0,
          requestedAt: now - 2_000,
          runId: 'run-bbc',
          skipped: 0,
          state: 'failed',
          stopBefore: null,
          strikes: 0,
          unresolved: 0,
          unresolvedOverflow: 0,
          written: 0,
        },
        userId: USER_ID,
      },
      {
        createdAt: now - 20_000,
        lastSyncedAt: now - 1_000,
        latestEpisodeTitle: null,
        latestTitle: null,
        latestWatchedAt: null,
        pk: `USER#${USER_ID}`,
        profileId: 'p1',
        profileName: 'Alex',
        secret: 'ANOTHER_SECRET',
        service: 'netflix',
        sk: 'SERVICE#netflix',
        status: 'ok',
        total: 100,
        userAgent: null,
        userId: USER_ID,
        via: 'extension',
      },
      {
        pk: `USER#${USER_ID}`,
        service: 'netflix',
        sk: 'SYNC#netflix',
        sync: {
          error: null,
          films: 0,
          finishedAt: now - 1_000,
          heartbeatAt: now - 1_000,
          newest: now - 3_000,
          nightly: false,
          notThisShow: 0,
          page: 1,
          requestedAt: now - 5_000,
          runId: 'run-nflx',
          skipped: 2,
          state: 'ok',
          stopBefore: null,
          strikes: 0,
          unresolved: 1,
          unresolvedOverflow: 0,
          written: 6,
        },
        userId: USER_ID,
      },
      {
        open: 3,
        pk: `USER#${USER_ID}`,
        sk: 'UNRESOLVEDCOUNT#netflix',
      },
    ]);

    const response = await request('/me/connections', { as: USER_ID });
    expect(response.status).toBe(200);
    const rawText = await response.text();
    expect(rawText).not.toContain('TOP_SECRET_SEALED_SESSION');
    expect(rawText).not.toContain('ANOTHER_SECRET');

    const body = JSON.parse(rawText) as {
      connections: Array<{
        service: string;
        firstSince?: number | null;
        linkedAt: number | null;
        profileName: string | null;
        status: string;
        unresolvedCount: number;
        sync: {
          state: string;
          error: string | null;
          nightly: boolean;
          stalled: boolean;
          written: number;
        } | null;
      }>;
    };
    expect(body.connections.map((c) => c.service)).toEqual(['netflix', 'bbc']);
    // When each was linked, for the wallet's order
    expect(body.connections.map((c) => c.linkedAt)).toEqual([
      now - 20_000,
      now - 10_000,
    ]);
    // How far back each first sync read; unknown where none asked
    expect(body.connections.map((c) => c.firstSince)).toEqual([
      undefined,
      now - 30 * 86_400_000,
    ]);
    expect(body.connections[0]).toMatchObject({
      profileName: 'Alex',
      service: 'netflix',
      status: 'ok',
      sync: {
        error: null,
        nightly: false,
        stalled: false,
        state: 'ok',
        written: 6,
      },
      unresolvedCount: 3,
    });
    expect(body.connections[1]).toMatchObject({
      profileName: null,
      service: 'bbc',
      status: 'ok',
      sync: {
        error: 'failed',
        nightly: true,
        stalled: false,
        state: 'failed',
        written: 0,
      },
      unresolvedCount: 0,
    });
    expect(body.connections[0]).toMatchObject({ resumeFrom: null, total: 100 });
  });

  it('says where the last sync reached on a link made again, until its first sync', async () => {
    const now = Date.now();
    db.seed('Connections', [
      {
        createdAt: now - 10_000,
        lastSyncedAt: null,
        pk: `USER#${USER_ID}`,
        profileId: 'p1',
        profileName: 'Alex',
        secret: 'SEALED',
        service: 'netflix',
        sk: 'SERVICE#netflix',
        status: 'ok',
        syncedThrough: now - 86_400_000,
        total: null,
        userAgent: null,
        userId: USER_ID,
        via: 'app',
      },
    ]);

    const response = await request('/me/connections', { as: USER_ID });
    const body = (await response.json()) as {
      connections: ReadonlyArray<Record<string, unknown>>;
    };
    expect(body.connections[0]).toMatchObject({
      resumeFrom: now - 86_400_000,
      total: null,
    });
  });
});
