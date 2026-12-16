import type { ConnectionSummary } from '@tvseri.es/schemas';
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

const { GET } = await import('./route');

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

const read = () => GET(appRequest('/me/connections'), undefined);

const LAST_SYNC = Date.UTC(2026, 10, 11, 21, 14);

/** The API's one list of the viewer's links; every read it answers counted */
const answerLinks = (connections: ReadonlyArray<ConnectionSummary>) => {
  const asked: string[] = [];
  answerApiReads([/^\/me\/connections(\/.*)?$/], ({ pathname }) => {
    asked.push(pathname);
    return pathname === '/me/connections'
      ? Response.json({ connections })
      : Response.json({ error: 'not asked' }, { status: 500 });
  });
  return asked;
};

const netflix = (
  overrides: Partial<ConnectionSummary> = {},
): ConnectionSummary => ({
  lastSyncedAt: LAST_SYNC,
  profileName: 'Robin',
  service: 'netflix',
  status: 'ok',
  sync: null,
  unresolvedCount: 0,
  ...overrides,
});

describe('GET /api/app/me/connections', () => {
  it('words every card from one read of the viewer’s links', async () => {
    const asked = answerLinks([]);
    const res = await read();
    expect(res.status).toBe(200);
    expect(asked).toEqual(['/me/connections']);
    const body = await res.json();
    expect(body.summary).toBeNull();
    expect(body.opens).toBeNull();
    const card = body.cards.find(({ id }: { id: string }) => id === 'netflix');
    expect(card).toMatchObject({
      connect: 'Connect',
      pill: null,
      state: 'none',
      status: { at: null, strong: false, text: 'Not connected' },
    });
    expect(card.steps.at(1)).toBe(
      'Switch to the profile whose history you want here, then press Done.',
    );
    // Connect's sign-in rides on the card: no code, as the app is signed in
    expect(card.signIn).toMatchObject({
      cookieDomain: 'netflix.com',
      sessionCookie: 'NetflixId',
      userAgent: expect.stringMatching(/Macintosh/),
      words: { title: 'Connect Netflix' },
    });
    expect(body.words.done).toBe('Done');
    await expectContract('connections', 'none', body);
  });

  it('says the extension connects Disney+, with no Connect and no sign-in, as the web without it', async () => {
    answerLinks([]);
    const body = await (await read()).json();
    const card = body.cards.find(({ id }: { id: string }) => id === 'disney');
    expect(card).toMatchObject({
      connect: null,
      note: 'Disney+ connects through the tvseri.es extension for Chrome on a computer.',
      pill: { tone: 'unavailable', word: 'Unavailable' },
      signIn: null,
      state: 'none',
      steps: [],
    });
  });

  it('shows a Disney+ link the extension made as any other, with Disconnect and no Connect again', async () => {
    answerLinks([
      netflix({ profileName: null, service: 'disney', status: 'signed-out' }),
    ]);
    const body = await (await read()).json();
    const card = body.cards.find(({ id }: { id: string }) => id === 'disney');
    expect(card).toMatchObject({
      connect: null,
      note: null,
      signIn: null,
      state: 'signed-out',
    });
    expect(card.reconnect).toContain('through the extension');
    await expectContract('connections', 'disney-extension', body);
  });

  it('shows a live link with its profile, the last sync’s moment and the brand’s pill', async () => {
    answerLinks([netflix()]);
    const body = await (await read()).json();
    expect(body.summary).toBe('Netflix connected');
    expect(body.cards[0]).toMatchObject({
      colours: { pill: { fill: '#e50914', ink: '#ffffff' } },
      connect: null,
      id: 'netflix',
      pill: { tone: 'connected', word: 'Connected' },
      profile: { name: 'Robin', title: 'Netflix profile' },
      state: 'on',
      status: {
        at: LAST_SYNC,
        strong: true,
        text: 'Syncing · Robin · last sync ',
      },
      steps: [],
    });
    await expectContract('connections', 'linked', body);
  });

  it('asks how far back while the first sync is still to start, with Sync now', async () => {
    answerLinks([netflix({ lastSyncedAt: null, sync: null })]);
    const body = await (await read()).json();
    const [card] = body.cards;
    expect(card).toMatchObject({
      state: 'wait',
      sync: { lead: 'No sync has run yet.', running: null, title: 'Sync' },
      syncNow: 'Sync now',
    });
    // The page's own table: the app finds each day on the phone's calendar
    expect(card.scope).toMatchObject({
      choices: [
        { back: { count: 7, kind: 'days' }, id: '1w', label: '1 week ago' },
        { back: { count: 1, kind: 'months' }, id: '1m' },
        { back: { count: 3, kind: 'months' }, id: '3m' },
        { back: { kind: 'start-of-year' }, id: 'year' },
      ],
      first: { count: 3, kind: 'months' },
      lines: { since: 'From {day} to today.' },
      resumeFrom: null,
      words: {
        everything: 'Everything',
        since: 'Since',
        title: 'How far back',
      },
    });
    await expectContract('connections', 'first-sync', body);
  });

  it('after linking again, leads with where the last sync reached', async () => {
    const reached = Date.UTC(2026, 10, 2, 21, 30);
    answerLinks([
      netflix({ lastSyncedAt: null, resumeFrom: reached, sync: null }),
    ]);
    const { scope } = (await (await read()).json()).cards[0];
    expect(scope.first).toEqual({ kind: 'last-sync' });
    expect(scope.choices[0]).toEqual({
      back: { kind: 'last-sync' },
      id: 'last',
      label: 'Last sync',
    });
    expect(scope.resumeFrom).toBe(reached);
  });

  it('shows a first sync under way with its counts, and asks no more', async () => {
    const requestedAt = LAST_SYNC + 60_000;
    answerLinks([
      netflix({
        lastSyncedAt: null,
        sync: {
          error: null,
          films: 0,
          finishedAt: null,
          nightly: false,
          notThisShow: 0,
          requestedAt,
          skipped: 3,
          stalled: false,
          state: 'running',
          unresolved: 0,
          unresolvedOverflow: 0,
          written: 12,
        },
      }),
    ]);
    const body = await (await read()).json();
    const [card] = body.cards;
    expect(card.scope).toBeNull();
    expect(card.sync.running).toBe(requestedAt);
    expect(card.sync.counts[0]).toEqual({
      count: 12,
      key: 'written',
      words: 'new episodes',
    });
    await expectContract('connections', 'syncing', body);
  });

  it('offers no Sync now once the first sync ran: the nightly takes it from there', async () => {
    answerLinks([netflix()]);
    const [card] = (await (await read()).json()).cards;
    expect(card.syncNow).toBeNull();
    expect(card.scope).toBeNull();
  });

  it('opens a link the service signed out, first, asking to connect again', async () => {
    answerLinks([netflix({ status: 'signed-out' })]);
    const body = await (await read()).json();
    expect(body.opens).toBe('netflix');
    expect(body.cards[0]).toMatchObject({
      connect: 'Connect again',
      id: 'netflix',
      pill: { tone: 'warning', word: 'Needs you' },
      state: 'signed-out',
    });
    expect(body.cards[0].reconnect).toContain('Press Connect again');
    await expectContract('connections', 'signed-out', body);
  });

  it('words the cards for a member the API can’t find, as with no services of theirs', async () => {
    answerLinks([netflix()]);
    const res = await GET(
      appRequest('/me/connections', { viewer: '01STUBNOBODY00000000000000' }),
      undefined,
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.cards[0]).toMatchObject({ id: 'netflix', state: 'on' });
  });

  it('fails the read when the API doesn’t answer, rather than call a card not connected', async () => {
    answerApiReads(['/me/connections'], () =>
      Response.json({ message: 'down' }, { status: 503 }),
    );
    const res = await read();
    expect(res.status).toBe(502);
  });
});
