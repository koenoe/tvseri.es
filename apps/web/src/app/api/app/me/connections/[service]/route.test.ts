import type {
  ConnectionStatus,
  ConnectionUnresolvedPage,
  NotThisShow,
  RecentScrobble,
} from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  answerApiReads,
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../_lib/testing/appCall';
import { expectContract } from '../../../_lib/testing/contract';
import { REVIEW_PAGE } from '../../../_lib/testing/reviewEntries';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

const { DELETE, GET } = await import('./route');

const disconnect = (service: string, query = '') =>
  DELETE(
    appRequest(`/me/connections/${service}${query}`, { method: 'DELETE' }),
    paramsOf({ service }),
  );

describe('DELETE /api/app/me/connections/:service', () => {
  it('disconnects the service and says so, as the web’s toast', async () => {
    const asked: string[] = [];
    answerApiReads(
      ['/me/connections/netflix'],
      ({ method, pathname, query }) => {
        asked.push(`${method} ${pathname}${query.size ? `?${query}` : ''}`);
        return new Response(null, { status: 204 });
      },
    );
    const res = await disconnect('netflix');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      removedAt: null,
      toast: { title: 'Netflix disconnected: nothing more syncs', undo: null },
    });
    expect(asked).toEqual(['DELETE /me/connections/netflix']);
    await expectContract('connections-disconnect', 'disconnected', body);
  });

  it('takes it out of Your services too, saying where it was, with Undo', async () => {
    const asked: string[] = [];
    answerApiReads(
      ['/me/connections/netflix'],
      ({ method, pathname, query }) => {
        asked.push(`${method} ${pathname}?${query}`);
        return Response.json({ removedAt: 2 });
      },
    );
    const body = await (await disconnect('netflix', '?remove=services')).json();
    expect(body).toEqual({
      removedAt: 2,
      toast: {
        title: 'Netflix disconnected and removed from Your services',
        undo: 'Undo',
      },
    });
    expect(asked).toEqual(['DELETE /me/connections/netflix?remove=services']);
    await expectContract('connections-disconnect', 'removed', body);
  });

  it('refuses a remove it doesn’t know, without calling the API', async () => {
    const asked: string[] = [];
    answerApiReads(['/me/connections/netflix'], ({ pathname }) => {
      asked.push(pathname);
      return new Response(null, { status: 204 });
    });
    expect((await disconnect('netflix', '?remove=everything')).status).toBe(
      400,
    );
    expect(asked).toEqual([]);
  });

  // PR #1017 answered every failure 502, so a deleted account stayed signed in
  it('passes AccountGone through as the sign-out', async () => {
    answerApiReads(['/me/connections/netflix'], () =>
      Response.json({ message: 'AccountGone' }, { status: 401 }),
    );
    const res = await disconnect('netflix');
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'AccountGone' });
  });

  it('is a 404 for a service that isn’t one', async () => {
    expect((await disconnect('myspace')).status).toBe(404);
  });
});

const NOW = Date.UTC(2026, 10, 15, 12);
const HOUR = 3_600_000;

const status = (
  overrides: Partial<ConnectionStatus> = {},
): ConnectionStatus => ({
  connected: false,
  lastSyncedAt: null,
  latest: null,
  profileName: null,
  recent: [],
  resumeFrom: null,
  status: null,
  sync: null,
  total: null,
  unresolvedCount: 0,
  week: [],
  ...overrides,
});

const mark = (
  episodeNumber: number,
  watchedAt: number,
  overrides: Partial<RecentScrobble> = {},
): RecentScrobble => ({
  episodeNumber,
  episodeTitle: `Episode ${episodeNumber}`,
  seasonNumber: 1,
  seriesId: 136315,
  title: 'The Bear',
  watchedAt,
  ...overrides,
});

/** The API's card status, remembered titles and review page; every read counted */
const answerCard = (
  card: ConnectionStatus | Response,
  remembered: ReadonlyArray<NotThisShow> = [],
  review: ConnectionUnresolvedPage | Response = { items: [], nextCursor: null },
) => {
  const asked: string[] = [];
  answerApiReads([/^\/me\/connections\/netflix/], ({ pathname }) => {
    asked.push(pathname);
    if (pathname.endsWith('/not-this-show')) {
      return Response.json({ items: remembered });
    }
    if (pathname.endsWith('/unresolved')) {
      return review instanceof Response ? review : Response.json(review);
    }
    return card instanceof Response ? card : Response.json(card);
  });
  return asked;
};

/** The last sync, finished, with `overflow` entries the list couldn't keep */
const syncRun = (overflow: number): ConnectionStatus['sync'] => ({
  error: null,
  films: 0,
  finishedAt: NOW - HOUR,
  notThisShow: 0,
  requestedAt: NOW - 2 * HOUR,
  skipped: 0,
  stalled: false,
  state: 'ok',
  unresolved: 0,
  unresolvedOverflow: overflow,
  written: 0,
});

const detail = (service = 'netflix') =>
  GET(appRequest(`/me/connections/${service}`), paramsOf({ service }));

describe('GET /api/app/me/connections/:service', () => {
  it('is nothing more for a card never linked, from the card’s and the remembered titles’ reads', async () => {
    const asked = answerCard(status());
    const res = await detail();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      activity: null,
      latest: null,
      notThisShow: null,
      review: null,
    });
    // the review's page is read beside the status, whatever it then says
    expect([...asked].sort()).toEqual([
      '/me/connections/netflix',
      '/me/connections/netflix/not-this-show',
      '/me/connections/netflix/unresolved',
    ]);
    await expectContract('connection-detail', 'not-connected', body);
  });

  it('shows the link’s newest entry while the first sync is still to land', async () => {
    const watchedAt = NOW - 2 * HOUR;
    answerCard(
      status({
        connected: true,
        latest: { episodeTitle: 'System', title: 'The Bear', watchedAt },
        status: 'ok',
      }),
    );
    const body = await (await detail()).json();
    expect(body.activity).toBeNull();
    expect(body.latest).toEqual({
      at: { at: watchedAt, prefix: 'Watched ', style: 'at' },
      episodeTitle: 'System',
      title: 'The Bear',
    });
    await expectContract('connection-detail', 'waiting', body);
  });

  it('draws the live activity: the spotlight on its show, every mark once for the week', async () => {
    const newest = mark(3, NOW - HOUR);
    const older = mark(2, NOW - 26 * HOUR, { episodeTitle: undefined });
    const weekOnly = mark(1, NOW - 50 * HOUR);
    answerCard(
      status({
        connected: true,
        lastSyncedAt: NOW - HOUR,
        // the link's newest entry stays the web's line, never the activity's
        latest: { episodeTitle: null, title: 'A film', watchedAt: NOW },
        recent: [newest, older],
        status: 'ok',
        week: [newest, older, weekOnly],
      }),
    );
    const body = await (await detail()).json();
    expect(body.latest).toBeNull();
    expect(body.activity).toMatchObject({
      heading: 'Last watched',
      latestCount: 2,
      spotlight: {
        at: { at: newest.watchedAt, prefix: '', style: 'day-first' },
        code: 'S01E03',
        episodeTitle: 'Episode 3',
      },
      words: {
        latest: 'Latest Netflix marks',
        onDay: 'Netflix marks on {day}',
        week: 'Your week on Netflix',
      },
    });
    expect(body.activity.show.title).toBe('The Bear');
    expect(
      body.activity.marks.map(
        ({ at, code }: { at: { at: number }; code: string }) => [code, at.at],
      ),
    ).toEqual([
      ['S01E03', newest.watchedAt],
      ['S01E02', older.watchedAt],
      ['S01E01', weekOnly.watchedAt],
    ]);
    await expectContract('connection-detail', 'live', body);
  });

  it('draws no activity on a link the service signed out: the card asks to connect again', async () => {
    const newest = mark(3, NOW - HOUR);
    answerCard(
      status({
        connected: true,
        lastSyncedAt: NOW - HOUR,
        recent: [newest],
        status: 'signed-out',
        week: [newest],
      }),
    );
    const body = await (await detail()).json();
    expect(body).toEqual({
      activity: null,
      latest: null,
      notThisShow: null,
      review: null,
    });
    await expectContract('connection-detail', 'signed-out', body);
  });

  it('keeps the activity of a link whose last sync stopped on the service’s side', async () => {
    const newest = mark(3, NOW - HOUR);
    answerCard(
      status({
        connected: true,
        lastSyncedAt: NOW - 3 * HOUR,
        recent: [newest],
        status: 'ok',
        sync: {
          error: 'failed',
          films: 0,
          finishedAt: NOW - HOUR,
          notThisShow: 0,
          requestedAt: NOW - 2 * HOUR,
          skipped: 0,
          stalled: false,
          state: 'failed',
          unresolved: 0,
          unresolvedOverflow: 0,
          written: 0,
        },
        week: [newest],
      }),
    );
    const body = await (await detail()).json();
    expect(body.activity).toMatchObject({ latestCount: 1 });
    await expectContract('connection-detail', 'stopped', body);
  });

  it('lists the remembered wrong matches, kept across a Disconnect', async () => {
    const at = Date.UTC(2026, 9, 2, 20);
    answerCard(status(), [
      { at, seriesId: 136315, serviceTitle: 'Bear', title: 'bear' },
    ]);
    const body = await (await detail()).json();
    expect(body.notThisShow).toMatchObject({
      lede: 'Netflix titles that later syncs won’t match to these series.',
      title: 'Wrong series',
      words: { forget: 'Forget' },
    });
    const [item] = body.notThisShow.items;
    expect(item).toMatchObject({
      at: { at, prefix: '', style: 'day' },
      seriesId: 136315,
      title: 'bear',
    });
    expect(item.line).toMatch(/^“Bear” isn’t The Bear/);
    expect(item.forgetLabel).toBe(`Forget ${item.line}`);
    await expectContract('connection-detail', 'not-this-show', body);
  });

  it('lists what the sync couldn’t settle, its first page in the card’s groups, and what didn’t fit', async () => {
    answerCard(
      status({
        connected: true,
        lastSyncedAt: NOW - HOUR,
        status: 'ok',
        sync: syncRun(12),
        unresolvedCount: 60,
      }),
      [],
      { items: [...REVIEW_PAGE], nextCursor: '8106' },
    );
    const body = await (await detail()).json();
    expect(body.review).toMatchObject({
      count: 60,
      nextCursor: '8106',
      overflow: '12 more weren’t kept: the list was full',
      title: 'To review',
      words: {
        count: '{n} entry the sync couldn’t settle · fix them here, or skip',
        counts: '{n} entries the sync couldn’t settle · fix them here, or skip',
        item: '{n} entry',
        items: '{n} entries',
        search: {
          found: '{n} series found',
          none: '“{query}” · no series. tvseri.es tracks series, so films can’t come in.',
        },
      },
    });
    expect(
      body.review.groups.map(
        ({ id, items }: { id: string; items: unknown[] }) => [id, items.length],
      ),
    ).toEqual([
      ['ambiguous', 1],
      ['not-found', 2],
      ['looks-watched', 1],
    ]);
    await expectContract('connection-detail', 'review', body);
  });

  it('tells the overflow alone without reading a page, and leaves an unreadable page out', async () => {
    const synced = {
      connected: true,
      lastSyncedAt: NOW - HOUR,
      status: 'ok',
    } as const;
    const asked = answerCard(
      status({
        ...synced,
        sync: syncRun(1),
      }),
    );
    const overflowOnly = (await (await detail()).json()).review;
    expect(overflowOnly).toMatchObject({
      count: 0,
      nextCursor: null,
      overflow: '1 more wasn’t kept: the list was full',
    });
    expect(
      overflowOnly.groups.flatMap(({ items }: { items: unknown[] }) => items),
    ).toEqual([]);
    expect(asked.filter((path) => path.endsWith('/unresolved'))).toHaveLength(
      1,
    );
    answerCard(
      status({ ...synced, unresolvedCount: 3 }),
      [],
      Response.json({ message: 'down' }, { status: 503 }),
    );
    const res = await detail();
    expect(res.status).toBe(200);
    expect((await res.json()).review).toBeNull();
  });

  it('is a failed read when the card’s status can’t be read, and passes AccountGone through', async () => {
    answerCard(Response.json({ message: 'down' }, { status: 503 }));
    expect((await detail()).status).toBe(502);
    answerCard(Response.json({ message: 'AccountGone' }, { status: 401 }));
    const res = await detail();
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'AccountGone' });
  });

  it('is a 404 for a service that isn’t one', async () => {
    expect((await detail('myspace')).status).toBe(404);
  });
});
