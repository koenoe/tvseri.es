import type { RecentScrobble, WebhookStatus } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  answerApiReads,
  appRequest,
  useStubApi,
  verifyStubToken,
} from '../../_lib/testing/appCall';
import { expectContract } from '../../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
  // The URL starts with the site's origin: the production one here
  vi.stubEnv('SITE_URL', 'https://www.tvseri.es');
});

const { DELETE, GET, PATCH, POST } = await import('./route');

const STATUS = '/webhook/type/plex/status';
const WEBHOOK = '/webhook/type/plex';

const NOW = Date.UTC(2026, 10, 12, 21, 14);
const HOUR = 3_600_000;
const ROBIN = { id: 1, title: 'Robin' };

const mark = (episodeNumber: number, watchedAt: number): RecentScrobble => ({
  episodeNumber,
  episodeTitle: `Episode ${episodeNumber}`,
  seasonNumber: 1,
  seriesId: 136315,
  title: 'The Bear',
  watchedAt,
});

/** A connected Plex's status, as the API answers it */
const connected = (overrides: Partial<WebhookStatus> = {}): WebhookStatus =>
  ({
    connected: true,
    createdAt: '2026-11-01T10:00:00.000Z',
    lastAccount: null,
    lastReceivedAt: null,
    onlyAccount: null,
    paused: false,
    recent: [],
    urlWorks: true,
    week: [],
    ...overrides,
  }) as WebhookStatus;

const NOT_CONNECTED = { connected: false } as WebhookStatus;

/** The API's Plex: its status (a Response to fail it), and every write it was sent */
const answerPlex = (
  status: WebhookStatus | Response,
  write: Response = new Response(null, { status: 204 }),
) => {
  const asked: string[] = [];
  answerApiReads([STATUS, WEBHOOK], ({ body, method, pathname }) => {
    if (pathname === STATUS) {
      return status instanceof Response
        ? status.clone()
        : Response.json(status);
    }
    asked.push(`${method}${body ? ` ${JSON.stringify(body)}` : ''}`);
    return write.clone();
  });
  return asked;
};

const call = (handler: typeof POST, method: string, body?: unknown) =>
  handler(
    appRequest('/me/plex', {
      body: body === undefined ? undefined : JSON.stringify(body),
      method,
    }),
    undefined,
  );

describe('GET /api/app/me/plex', () => {
  it('draws the live activity once a play arrived: Last scrobble, the week, the latest marks', async () => {
    const newest = mark(3, NOW - HOUR);
    const older = mark(2, NOW - 26 * HOUR);
    answerPlex(
      connected({
        lastAccount: ROBIN,
        lastReceivedAt: newest.watchedAt,
        recent: [newest, older],
        week: [newest, older],
      }),
    );
    const res = await GET(appRequest('/me/plex'), undefined);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.activity).toMatchObject({
      heading: 'Last scrobble',
      latestCount: 2,
      spotlight: { code: 'S01E03', episodeTitle: 'Episode 3' },
      words: {
        latest: 'Latest Plex marks',
        onDay: 'Plex marks on {day}',
        week: 'Your week on Plex',
      },
    });
    expect(body.activity.show.title).toBe('The Bear');
    await expectContract('plex', 'live', body);
  });

  it('has no activity before the first play, nor while the URL is refused', async () => {
    answerPlex(connected());
    expect(await (await GET(appRequest('/me/plex'), undefined)).json()).toEqual(
      { activity: null },
    );
    answerPlex(
      connected({
        lastReceivedAt: NOW,
        recent: [mark(1, NOW)],
        urlWorks: false,
      }),
    );
    const broken = await (await GET(appRequest('/me/plex'), undefined)).json();
    expect(broken).toEqual({ activity: null });
    await expectContract('plex', 'no-activity', broken);
  });

  it('is a failed read when the status can’t be read, and passes AccountGone through', async () => {
    answerPlex(Response.json({ message: 'down' }, { status: 503 }));
    expect((await GET(appRequest('/me/plex'), undefined)).status).toBe(502);
    answerPlex(Response.json({ message: 'AccountGone' }, { status: 401 }));
    const res = await GET(appRequest('/me/plex'), undefined);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'AccountGone' });
  });
});

describe('the Plex writes', () => {
  it('creates a URL and answers the card read again, waiting for a play', async () => {
    const asked = answerPlex(connected());
    const res = await call(POST, 'POST');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    const body = await res.json();
    expect(asked).toEqual(['POST']);
    expect(body.plex).toMatchObject({ create: null, state: 'wait' });
    await expectContract('plex-write', 'created', body);
  });

  it('pauses, with the card in its paused state', async () => {
    const asked = answerPlex(
      connected({ lastAccount: ROBIN, lastReceivedAt: NOW, paused: true }),
    );
    const body = await (await call(PATCH, 'PATCH', { paused: true })).json();
    expect(asked).toEqual(['PATCH {"paused":true}']);
    expect(body.plex).toMatchObject({
      options: {
        pause: {
          on: true,
          paused: 'Scrobbling paused',
          resumed: 'Scrobbling resumed',
          undo: 'Undo',
        },
      },
      state: 'paused',
    });
    await expectContract('plex-write', 'paused', body);
  });

  it('limits plays to one account, or opens them to everyone', async () => {
    const asked = answerPlex(connected({ lastAccount: ROBIN }));
    await call(PATCH, 'PATCH', { onlyAccountId: 1 });
    await call(PATCH, 'PATCH', { onlyAccountId: null });
    expect(asked).toEqual([
      'PATCH {"onlyAccountId":1}',
      'PATCH {"onlyAccountId":null}',
    ]);
  });

  it('refuses a change that changes nothing, or isn’t one, without calling the API', async () => {
    const asked = answerPlex(connected());
    expect((await call(PATCH, 'PATCH', {})).status).toBe(400);
    expect((await call(PATCH, 'PATCH', { paused: 'yes' })).status).toBe(400);
    expect(
      (await call(PATCH, 'PATCH', { paused: true, url: 'x' })).status,
    ).toBe(400);
    expect(asked).toEqual([]);
  });

  it('disconnects, with the card setting up again', async () => {
    const asked = answerPlex(NOT_CONNECTED);
    const body = await (await call(DELETE, 'DELETE')).json();
    expect(asked).toEqual(['DELETE']);
    expect(body.plex).toMatchObject({ actions: null, state: 'none' });
    await expectContract('plex-write', 'disconnected', body);
  });

  it('answers no card when the status can’t be read again: the write went through', async () => {
    answerPlex(Response.json({ message: 'down' }, { status: 503 }));
    const res = await call(POST, 'POST');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ plex: null });
    await expectContract('plex-write', 'unread', body);
  });

  it('is a failed write when the API refuses it, and passes AccountGone through', async () => {
    answerPlex(
      connected(),
      Response.json({ message: 'down' }, { status: 503 }),
    );
    expect((await call(DELETE, 'DELETE')).status).toBe(502);
    answerPlex(
      connected(),
      Response.json({ message: 'AccountGone' }, { status: 401 }),
    );
    const res = await call(PATCH, 'PATCH', { paused: true });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'AccountGone' });
  });
});
