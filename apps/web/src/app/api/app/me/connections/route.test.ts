import type {
  ConnectionStatus,
  ConnectionSummary,
  RecentScrobble,
  WebhookStatus,
} from '@tvseri.es/schemas';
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
  // Plex's URL starts with the site's origin: the production one here
  vi.stubEnv('SITE_URL', 'https://www.tvseri.es');
});

const read = () => GET(appRequest('/me/connections'), undefined);

const LAST_SYNC = Date.UTC(2026, 10, 11, 21, 14);

const NO_PLEX: WebhookStatus = {
  connected: false,
  lastReceivedAt: null,
  paused: false,
  urlWorks: true,
} as WebhookStatus;

/**
 * The API's one list of the viewer's links, and Plex's status beside it;
 * every read it answers counted. A linked service's own status answers only
 * where given: else it fails, and its pass goes without its reads.
 */
const answerLinks = (
  connections: ReadonlyArray<ConnectionSummary>,
  plex: WebhookStatus | 'down' = NO_PLEX,
  statuses: Readonly<Record<string, ConnectionStatus>> = {},
  notThisShow: Readonly<Record<string, number>> = {},
) => {
  const asked: string[] = [];
  answerApiReads(
    [/^\/me\/connections(\/.*)?$/, /^\/webhook\//],
    ({ pathname }) => {
      asked.push(pathname);
      if (pathname === '/webhook/type/plex/status') {
        return plex === 'down'
          ? Response.json({ message: 'down' }, { status: 503 })
          : Response.json(plex);
      }
      if (pathname === '/me/connections') {
        return Response.json({ connections, notThisShow });
      }
      const one = statuses[pathname.replace('/me/connections/', '')];
      return one
        ? Response.json(one)
        : Response.json({ error: 'not asked' }, { status: 500 });
    },
  );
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

/** A first sync under way: the run as the API answers it */
const RUNNING: NonNullable<ConnectionSummary['sync']> = {
  error: null,
  films: 0,
  finishedAt: null,
  nightly: false,
  notThisShow: 0,
  requestedAt: LAST_SYNC,
  skipped: 0,
  stalled: false,
  state: 'running',
  unresolved: 0,
  unresolvedOverflow: 0,
  written: 0,
};

/** An episode a sync wrote, of a series the stub's TMDB knows */
const mark = (watchedAt: number, episodeNumber: number): RecentScrobble => ({
  episodeNumber,
  episodeTitle: 'System',
  seasonNumber: 1,
  seriesId: 136315,
  title: 'The Bear',
  watchedAt,
});

/** A linked service's own status: its marks, newest first */
const linkedStatus = (
  recent: ReadonlyArray<RecentScrobble>,
): ConnectionStatus =>
  ({
    connected: true,
    lastSyncedAt: LAST_SYNC,
    latest: recent[0] ?? null,
    profileName: 'Robin',
    recent: [...recent],
    resumeFrom: null,
    status: 'ok',
    sync: null,
    total: null,
    unresolvedCount: 0,
    week: [...recent],
  }) as unknown as ConnectionStatus;

describe('GET /api/app/me/connections', () => {
  it('words every card from one read of the viewer’s links', async () => {
    const asked = answerLinks([]);
    const res = await read();
    expect(res.status).toBe(200);
    expect([...asked].sort()).toEqual([
      '/me/connections',
      '/webhook/type/plex/status',
    ]);
    const body = await res.json();
    // Nothing connected invites, as the web's Settings row does
    expect(body.summary).toBe('Netflix, Prime Video and more');
    expect(body.summaryAt).toBeNull();
    // No app opens a card on arrival any more: the answer doesn't say which
    expect(body).not.toHaveProperty('opens');
    expect(body.groups.streaming).toEqual({ title: 'Streaming services' });
    const card = body.cards.find(({ id }: { id: string }) => id === 'netflix');
    expect(card).toMatchObject({
      connect: 'Connect Netflix',
      disconnect: null,
      fact: null,
      pill: null,
      profile: null,
      state: 'none',
      status: { at: null, dot: 'none', strong: false, text: 'Not connected' },
      surface: 'available',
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

  it('counts each card’s remembered Not this series, linked or not', async () => {
    answerLinks([], NO_PLEX, {}, { bbc: 1, netflix: 2 });
    const body = await (await read()).json();
    const counts = Object.fromEntries(
      body.cards.map(
        ({ id, notThisShow }: { id: string; notThisShow: number }) => [
          id,
          notThisShow,
        ],
      ),
    );
    expect(counts).toMatchObject({ bbc: 1, netflix: 2, prime: 0 });
  });

  it('draws How it works in the app’s words: its own sign-in, never the extension’s', async () => {
    answerLinks([]);
    const { howItWorks } = await (await read()).json();
    expect(howItWorks).toMatchObject({
      caption:
        'Encrypted with a key held in AWS KMS (AES-256-GCM, tied to your account and the service). Only the sync job can decrypt it.',
      open: 'How it works',
      repo: {
        label: 'github.com/koenoe/tvseri.es',
        url: 'https://github.com/koenoe/tvseri.es',
      },
      title: 'How it works',
    });
    for (const layout of [howItWorks.across, howItWorks.down]) {
      expect(layout.zones[0].label).toBe('THE APP');
      expect(layout.nodes[0]).toMatchObject({
        icon: 'browser',
        title: 'tvseri.es app',
      });
      // The sync job: the one part that decrypts
      expect(
        layout.nodes.filter(({ accent }: { accent: boolean }) => accent),
      ).toEqual([expect.objectContaining({ icon: 'lock' })]);
      // The service's box, as the web draws it: Disney+ syncs only by hand
      expect(layout.service).toEqual({
        line: 'on the service',
        logos: ['netflix', 'prime', 'bbc', 'hbomax', 'paramount', 'appletv'],
        title: 'Watch history',
      });
    }
    // The web's drawing in the same order: the app keeps the geometry
    expect(howItWorks.across.pills).toHaveLength(8);
    expect(howItWorks.down.pills).toHaveLength(7);
    // Every word the member reads (an icon's name isn't one)
    const words = JSON.stringify(howItWorks, (key, value) =>
      key === 'icon' ? undefined : value,
    );
    expect(words).not.toMatch(/extension|browser|one-time code|Disney/i);
  });

  it('says the extension connects Disney+, with no Connect and no sign-in, as the web without it', async () => {
    answerLinks([]);
    const body = await (await read()).json();
    const card = body.cards.find(({ id }: { id: string }) => id === 'disney');
    expect(card).toMatchObject({
      connect: null,
      fact: { short: 'Manual', word: 'Manual sync only' },
      note: 'Disney+ connects through the tvseri.es extension for Chrome on a computer.',
      pill: { tone: 'unavailable', word: 'Unavailable' },
      signIn: null,
      state: 'none',
      status: { dot: 'dash' },
      steps: [],
      surface: 'unavailable',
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

  it('says where a Disney+ link syncs, and in words that nothing has come from it yet', async () => {
    const sync = { ...RUNNING, finishedAt: LAST_SYNC, state: 'ok' as const };
    answerLinks([netflix({ service: 'disney', sync })], NO_PLEX, {
      disney: linkedStatus([]),
    });
    const body = await (await read()).json();
    const card = body.cards.find(({ id }: { id: string }) => id === 'disney');
    expect(card).toMatchObject({
      lastWatched: null,
      note: 'Disney+ syncs through the tvseri.es extension for Chrome on a computer.',
      state: 'on',
      syncNow: null,
      week: { label: 'No episodes yet', marks: [] },
    });
    await expectContract('connections', 'disney-linked', body);
  });

  it('shows a live link with its profile, the last sync’s moment and the brand’s pill', async () => {
    answerLinks([netflix({ total: 1203 })], NO_PLEX, {
      netflix: linkedStatus([mark(LAST_SYNC - 1000, 2)]),
    });
    const body = await (await read()).json();
    expect(body.summary).toBe('Netflix connected');
    expect(body.cards[0]).toMatchObject({
      colours: { pill: { fill: '#e50914', ink: '#ffffff' } },
      connect: null,
      disconnect: {
        confirm: 'Disconnect Netflix',
        label: 'Disconnect',
        message:
          'Your Netflix history stops syncing here. What’s already marked stays.',
        remove: {
          confirm: 'Disconnect and remove from Your services',
          first: false,
        },
      },
      id: 'netflix',
      pill: { tone: 'connected', word: 'Connected' },
      profile: {
        line: 'Robin · 1,203 episodes in its history',
        title: 'Netflix profile',
      },
      state: 'on',
      // A few words for a closed pass; whose profile is the account's
      status: {
        after: null,
        at: LAST_SYNC,
        dot: 'receiving',
        strong: true,
        text: 'Last sync ',
      },
      steps: [],
      surface: 'connected',
      sync: { last: { at: LAST_SYNC, prefix: 'Last sync ', style: 'at' } },
    });
    expect(body.wallet).toEqual({ front: 'netflix', order: ['netflix'] });
    await expectContract('connections', 'linked', body);
  });

  it('asks how far back while the first sync is still to start, with Sync now', async () => {
    answerLinks([netflix({ lastSyncedAt: null, sync: null })]);
    const body = await (await read()).json();
    const [card] = body.cards;
    expect(card).toMatchObject({
      // No name yet: the row says whose profile it reads all the same
      profile: { line: 'Robin', title: 'Netflix profile' },
      state: 'wait',
      status: { dot: 'wait', text: 'First sync to start' },
      surface: 'available',
      sync: {
        last: null,
        lead: 'No sync has run yet.',
        running: null,
        title: 'Sync',
      },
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
    answerLinks(
      [
        netflix({
          lastSyncedAt: null,
          sync: {
            error: null,
            films: 0,
            finishedAt: null,
            nightly: false,
            notThisShow: 0,
            requestedAt,
            series: 1,
            since: Date.UTC(2026, 8, 11),
            skipped: 3,
            stalled: false,
            state: 'running',
            unresolved: 0,
            unresolvedOverflow: 0,
            written: 12,
          },
        }),
      ],
      NO_PLEX,
      {
        netflix: linkedStatus([mark(LAST_SYNC, 2)]),
      },
    );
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

  it('shows a first sync’s pass: what it brought in so far, counted by series, and how far back it reads', async () => {
    const since = Date.UTC(2026, 8, 11);
    answerLinks(
      [
        netflix({
          lastSyncedAt: null,
          sync: { ...RUNNING, series: 1, since, written: 2 },
        }),
      ],
      NO_PLEX,
      {
        netflix: linkedStatus([
          mark(LAST_SYNC - 1000, 2),
          mark(LAST_SYNC - 2000, 1),
        ]),
      },
    );
    const [card] = (await (await read()).json()).cards;
    expect(card).toMatchObject({
      broughtIn: {
        count: 1,
        empty: 'Series it finds land here.',
        posters: [{ seriesId: 136315 }],
        title: 'Brought in · 1',
      },
      pill: null,
      review: 0,
      state: 'wait',
      status: {
        after: null,
        at: null,
        dot: 'running',
        text: 'First sync running',
      },
      sync: {
        since: {
          at: since,
          line: 'From {day} to today.',
          title: 'How far back',
        },
      },
      week: null,
    });
  });

  it('says a first sync reads everything, and counts no series on a run from before they were counted', async () => {
    answerLinks(
      [netflix({ lastSyncedAt: null, sync: { ...RUNNING, since: null } })],
      NO_PLEX,
      { netflix: linkedStatus([]) },
    );
    const [card] = (await (await read()).json()).cards;
    expect(card.sync.since).toEqual({
      at: null,
      line: 'Your whole history, in one go.',
      title: 'How far back',
    });
    expect(card.broughtIn).toEqual({
      count: null,
      empty: 'Series it finds land here.',
      posters: [],
      title: 'Brought in',
    });
  });

  it('shows a live pass’s last watched with its series’ pictures and logo, its week and what’s left to review', async () => {
    const newest = mark(LAST_SYNC - 1000, 2);
    answerLinks([netflix({ unresolvedCount: 2 })], NO_PLEX, {
      netflix: linkedStatus([newest, mark(LAST_SYNC - 2000, 1)]),
    });
    const [card] = (await (await read()).json()).cards;
    expect(card.broughtIn).toBeNull();
    expect(card.review).toBe(2);
    expect(card.reviewCue).toEqual({ button: 'Review', line: '2 to review' });
    expect(card.sync.since).toBeNull();
    expect(card.lastWatched).toMatchObject({
      at: { at: newest.watchedAt, prefix: '', style: 'day-first' },
      code: 'S01E02',
      episode: 2,
      episodeTitle: 'System',
      heading: 'Last watched',
      seriesId: 136315,
    });
    const picture = expect.any(String);
    expect(card.lastWatched).toMatchObject({
      backdrop: picture,
      logo: picture,
      poster: picture,
    });
    expect(card.week).toEqual({
      label: 'Your week',
      marks: [newest.watchedAt, LAST_SYNC - 2000],
      title: expect.stringMatching(/Netflix/),
    });
  });

  it('says how far back a live pass’s first sync read, read only: a day', async () => {
    const since = Date.UTC(2026, 8, 11);
    answerLinks([netflix({ firstSince: since })]);
    const body = await (await read()).json();
    const [card] = body.cards;
    expect(card.sync.since).toEqual({
      at: since,
      line: 'From {day} to today.',
      title: 'How far back',
    });
    expect(card.scope).toBeNull();
    await expectContract('connections', 'linked-since', body);
  });

  it('says a live pass’s first sync read everything', async () => {
    answerLinks([netflix({ firstSince: null })]);
    const body = await (await read()).json();
    const [card] = body.cards;
    expect(card.sync.since).toMatchObject({ at: null, title: 'How far back' });
    expect(card.sync.since.line).not.toContain('{day}');
    await expectContract('connections', 'linked-everything', body);
  });

  it('leaves a pass without its reads when its status doesn’t answer, and still answers', async () => {
    answerLinks([netflix()]);
    const res = await read();
    expect(res.status).toBe(200);
    const [card] = (await res.json()).cards;
    expect(card).toMatchObject({ lastWatched: null, state: 'on', week: null });
  });

  it('carries a finished run’s series beside its counts, none on a run from before they were counted', async () => {
    const done = { ...RUNNING, finishedAt: LAST_SYNC, state: 'ok' as const };
    answerLinks([netflix({ sync: { ...done, series: 3, written: 12 } })]);
    expect((await (await read()).json()).cards[0].sync.series).toBe(3);
    answerLinks([netflix({ sync: done })]);
    expect((await (await read()).json()).cards[0].sync.series).toBeNull();
  });

  it('falls back to the newest entry the link read when no sync wrote a mark: no code, no picture', async () => {
    const latest = {
      episodeTitle: 'Woe’s Hollow',
      title: 'Severance',
      watchedAt: LAST_SYNC - 5000,
    };
    answerLinks([netflix({ status: 'signed-out' })], NO_PLEX, {
      netflix: { ...linkedStatus([]), latest } as ConnectionStatus,
    });
    const [card] = (await (await read()).json()).cards;
    expect(card.lastWatched).toEqual({
      at: { at: latest.watchedAt, prefix: '', style: 'day-first' },
      backdrop: null,
      code: null,
      episode: null,
      episodeTitle: 'Woe’s Hollow',
      heading: 'Last watched',
      logo: null,
      poster: null,
      season: null,
      seriesId: null,
      title: 'Severance',
    });
  });

  it('never says no sync has run beside a last sync whose run is gone', async () => {
    answerLinks([netflix({ sync: null })]);
    const [card] = (await (await read()).json()).cards;
    expect(card.sync.lead).toBeNull();
  });

  it('offers no Sync now once the first sync ran: the nightly takes it from there', async () => {
    answerLinks([netflix()]);
    const [card] = (await (await read()).json()).cards;
    expect(card.syncNow).toBeNull();
    expect(card.scope).toBeNull();
  });

  it('words a link the service signed out, asking to connect again', async () => {
    answerLinks([netflix({ status: 'signed-out' })], NO_PLEX, {
      netflix: linkedStatus([mark(LAST_SYNC - 1000, 2)]),
    });
    const body = await (await read()).json();
    // what it last brought in stays on the pass
    expect(body.cards[0].lastWatched).toMatchObject({ code: 'S01E02' });
    expect(body.cards[0]).toMatchObject({
      connect: 'Connect again',
      // A cancelled subscription, most likely: taking it out leads
      disconnect: { remove: { first: true } },
      id: 'netflix',
      // A pass's pill only says Connected: its status line says the fault
      pill: null,
      state: 'signed-out',
      status: { dot: 'need', strong: false },
      surface: 'available',
    });
    expect(body.cards[0].reconnect).toContain('Press Connect again');
    await expectContract('connections', 'signed-out', body);
  });

  it('asks to connect again on a changed profile, in the app’s words, never the site’s', async () => {
    answerLinks([
      netflix({
        sync: {
          error: 'profile-changed',
          films: 0,
          finishedAt: LAST_SYNC,
          nightly: true,
          notThisShow: 0,
          requestedAt: LAST_SYNC,
          skipped: 0,
          stalled: false,
          state: 'failed',
          unresolved: 0,
          unresolvedOverflow: 0,
          written: 0,
        },
      }),
    ]);
    const body = await (await read()).json();
    const [card] = body.cards;
    expect(card).toMatchObject({
      connect: 'Connect again',
      pill: null,
      signIn: { words: { title: 'Connect Netflix' } },
      state: 'on',
      status: { at: null, strong: false, text: 'Sync stopped' },
    });
    expect(card.sync.lead).toBe(
      'Netflix is on a different profile than the one you connected, so the sync stopped rather than mix in someone else’s viewing. Press Connect again, sign in and switch to the profile you want, then press Done.',
    );
    await expectContract('connections', 'profile-changed', body);
  });

  it('keeps the web’s words for a changed profile on a link the extension made: the app can’t sign in to it', async () => {
    answerLinks([
      netflix({
        service: 'disney',
        sync: {
          error: 'profile-changed',
          films: 0,
          finishedAt: LAST_SYNC,
          nightly: false,
          notThisShow: 0,
          requestedAt: LAST_SYNC,
          skipped: 0,
          stalled: false,
          state: 'failed',
          unresolved: 0,
          unresolvedOverflow: 0,
          written: 0,
        },
      }),
    ]);
    const body = await (await read()).json();
    const card = body.cards.find(({ id }: { id: string }) => id === 'disney');
    expect(card).toMatchObject({ connect: null, signIn: null });
    expect(card.sync.lead).toContain('disneyplus.com');
    expect(card.sync.lead).not.toContain('Press Connect again');
  });

  it('says a sync that stopped on the service’s side, with nothing to press', async () => {
    answerLinks([
      netflix({
        sync: {
          error: 'changed',
          films: 0,
          finishedAt: LAST_SYNC,
          nightly: true,
          notThisShow: 0,
          requestedAt: LAST_SYNC,
          skipped: 0,
          stalled: false,
          state: 'failed',
          unresolved: 0,
          unresolvedOverflow: 0,
          written: 0,
        },
      }),
    ]);
    const body = await (await read()).json();
    expect(body.summary).toBe('Netflix sync stopped');
    expect(body.cards[0]).toMatchObject({
      connect: null,
      pill: null,
      signIn: null,
      status: { at: null, dot: 'dash', text: 'Sync stopped' },
      surface: 'connected',
    });
    await expectContract('connections', 'stopped', body);
  });

  it('ends the Settings line with Plex’s last scrobble when Plex alone is receiving', async () => {
    const received = Date.UTC(2026, 10, 12, 21, 14);
    answerLinks([], {
      connected: true,
      createdAt: '2026-11-01T10:00:00.000Z',
      lastAccount: null,
      lastReceivedAt: received,
      onlyAccount: null,
      paused: false,
      recent: [mark(received, 3)],
      urlWorks: true,
      week: [mark(received, 3)],
    });
    const body = await (await read()).json();
    expect(body.summary).toBe('Plex receiving');
    expect(body.summaryAt).toEqual({
      at: received,
      prefix: 'Plex receiving · ',
      style: 'time-first',
    });
    await expectContract('connections', 'plex-receiving', body);
  });

  it('leaves Plex out of the line and its card out when its status doesn’t answer, and still answers', async () => {
    answerLinks([netflix()], 'down');
    const res = await read();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.summary).toBe('Netflix connected');
    // never "Not connected": the app can't say how Plex stands
    expect(body.plex).toBeNull();
  });
});

describe('GET /api/app/me/connections: Plex’s card', () => {
  const ROBIN = { id: 1, title: 'Robin' };
  const RECEIVED = Date.UTC(2026, 10, 12, 21, 14);

  /** A connected Plex's status, as the API answers it */
  const plex = (overrides: Partial<WebhookStatus> = {}): WebhookStatus =>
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

  const cardOf = async (status: WebhookStatus) => {
    answerLinks([], status);
    return (await (await read()).json()).plex;
  };

  it('asks for a URL while not connected, under the Media server heading', async () => {
    answerLinks([]);
    const body = await (await read()).json();
    expect(body.groups.mediaServer).toEqual({
      note: 'Needs Plex Pass',
      title: 'Media server',
    });
    expect(body.plex).toMatchObject({
      actions: null,
      create: {
        label: 'Create my Plex URL',
        toast:
          'Created your webhook URL: paste it into Plex. It works within a minute.',
      },
      name: 'Plex',
      options: null,
      pill: null,
      state: 'none',
      status: { at: null, dot: 'none', strong: false, text: 'Not connected' },
      surface: 'available',
      url: null,
    });
    expect(body.plex.steps).toHaveLength(3);
    expect(body.plex.steps[0]).toMatch(/^Create and copy your URL/);
  });

  it('waits for the first play under the URL, its steps folded in', async () => {
    const card = await cardOf(plex());
    expect(card).toMatchObject({
      create: null,
      pill: null,
      state: 'wait',
      status: { dot: 'wait', text: 'Waiting for its first play' },
      surface: 'available',
      url: {
        mask: '••••••••••••••••••••••••',
        prefix: 'https://www.tvseri.es/api/webhooks/scrobble/plex?token=',
      },
    });
    expect(card.steps[0]).toMatch(/^Copy your URL/);
    // no play has named an account: "Only you" is off and says why
    expect(card.options.who).toEqual({
      all: 'Everyone',
      choice: 'all',
      lines: {
        all: 'Once Plex has sent a play, you can limit it to that account.',
        me: 'Once Plex has sent a play, you can limit it to that account.',
      },
      me: { accountId: null, label: 'Only you' },
      title: 'Whose plays count',
    });
    await expectContract(
      'connections',
      'plex-wait',
      await (await read()).json(),
    );
  });

  it('receives: the brand’s pill and surface, the last play’s moment, no steps', async () => {
    const card = await cardOf(
      plex({ lastAccount: ROBIN, lastReceivedAt: RECEIVED }),
    );
    expect(card).toMatchObject({
      pill: { tone: 'connected', word: 'Connected' },
      state: 'on',
      status: {
        at: RECEIVED,
        dot: 'receiving',
        strong: true,
        text: 'Last play ',
      },
      steps: [],
      surface: 'connected',
    });
    expect(card.options.who.me).toEqual({ accountId: 1, label: 'Only Robin' });
    expect(card.url.words.title).toBe('Your URL');
    expect(card.options.who.lines).toEqual({
      all: 'Every play on your server marks your history.',
      me: 'Plays by other Plex users on your server are ignored.',
    });
    expect(card.actions.newUrl).toEqual({
      confirm: 'Create a new URL',
      label: 'New URL',
      message:
        'Your current URL stops working straight away. You’ll paste the new one into Plex.',
      toast: 'New URL created: paste it into Plex. It works within a minute.',
    });
  });

  it('shows its last scrobble with the series’ poster, and its week, once a play arrived', async () => {
    const play = mark(RECEIVED, 3);
    const card = await cardOf(
      plex({ lastReceivedAt: RECEIVED, recent: [play], week: [play] }),
    );
    expect(card.lastWatched).toMatchObject({
      code: 'S01E03',
      heading: 'Last scrobble',
      seriesId: 136315,
    });
    expect(card.lastWatched.poster).toEqual(expect.any(String));
    expect(card.week).toEqual({
      label: 'Your week',
      marks: [RECEIVED],
      title: expect.stringMatching(/Plex/),
    });
    expect(card.colours).toMatchObject({
      glow: { height: 165, width: 290 },
      ground: '#1d1a15',
      lit: 0.1,
      lit2: 0.08,
    });
  });

  it('is paused: its own line, still in the brand’s colours, with one account only', async () => {
    const card = await cardOf(
      plex({
        lastAccount: ROBIN,
        lastReceivedAt: RECEIVED,
        onlyAccount: ROBIN,
        paused: true,
      }),
    );
    expect(card).toMatchObject({
      options: { pause: { on: true }, who: { choice: 'me' } },
      pill: { tone: 'connected', word: 'Connected' },
      state: 'paused',
      status: {
        at: null,
        dot: 'paused',
        strong: false,
        text: 'Paused',
      },
      steps: [],
      surface: 'connected',
    });
    answerLinks(
      [],
      plex({
        lastAccount: ROBIN,
        lastReceivedAt: RECEIVED,
        onlyAccount: ROBIN,
        paused: true,
      }),
    );
    await expectContract(
      'connections',
      'plex-paused',
      await (await read()).json(),
    );
  });

  it('paused before any play looks like waiting, though its line says paused', async () => {
    const card = await cardOf(plex({ paused: true }));
    expect(card).toMatchObject({
      pill: null,
      state: 'paused',
      status: { dot: 'paused', text: 'Paused' },
      surface: 'available',
    });
    expect(card.steps[0]).toMatch(/^Copy your URL/);
    answerLinks([], plex({ paused: true }));
    await expectContract(
      'connections',
      'plex-paused-before-play',
      await (await read()).json(),
    );
  });

  it('needs a new URL when the edge refuses this one', async () => {
    const card = await cardOf(
      plex({ lastReceivedAt: RECEIVED, urlWorks: false }),
    );
    expect(card).toMatchObject({
      pill: null,
      state: 'broken',
      status: {
        at: null,
        dot: 'need',
        text: 'URL not working',
      },
      surface: 'available',
    });
    expect(card.steps[0]).toMatch(/^Copy your URL/);
    answerLinks([], plex({ lastReceivedAt: RECEIVED, urlWorks: false }));
    await expectContract(
      'connections',
      'plex-broken',
      await (await read()).json(),
    );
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

/** The app's config with these services closed */
const closeServices = (...closed: string[]) =>
  answerApiReads([/^\/config$/], () =>
    Response.json({
      builds: { ios: { minimum: 1, recommended: 1 } },
      connections: { closed },
    }),
  );

describe('a service closed for now (the app’s config)', () => {
  const idsOf = async () => {
    const body = (await (await read()).json()) as Readonly<{
      cards: ReadonlyArray<Readonly<{ id: string }>>;
    }>;
    return body.cards.map(({ id }) => id);
  };

  it('has no card, for every member alike', async () => {
    answerLinks([]);
    const before = await idsOf();
    closeServices('netflix');
    expect(await idsOf()).toEqual(before.filter((id) => id !== 'netflix'));
  });

  it('keeps the card of a member who connected it, to disconnect', async () => {
    answerLinks([netflix()]);
    closeServices('netflix', 'prime');
    const ids = await idsOf();
    expect(ids).toContain('netflix');
    expect(ids).not.toContain('prime');
  });
});
