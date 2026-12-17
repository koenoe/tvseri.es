import type { ConnectionSummary, WebhookStatus } from '@tvseri.es/schemas';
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

const NO_PLEX: WebhookStatus = {
  connected: false,
  lastReceivedAt: null,
  paused: false,
  urlWorks: true,
} as WebhookStatus;

/**
 * The API's one list of the viewer's links, and Plex's status beside it;
 * every read it answers counted
 */
const answerLinks = (
  connections: ReadonlyArray<ConnectionSummary>,
  plex: WebhookStatus | 'down' = NO_PLEX,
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
      return pathname === '/me/connections'
        ? Response.json({ connections })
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
    expect(body.opens).toBeNull();
    expect(body.groups.streaming).toEqual({
      hint: {
        lead: 'Problems first, then in the order of your',
        link: 'streaming services',
      },
      title: 'Streaming services',
    });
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

  it('shows a live link with its profile, the last sync’s moment and the brand’s pill', async () => {
    answerLinks([netflix({ total: 1203 })]);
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
      status: {
        at: LAST_SYNC,
        dot: 'receiving',
        strong: true,
        text: 'Syncing · Robin · last sync ',
      },
      steps: [],
      surface: 'connected',
      sync: { last: { at: LAST_SYNC, prefix: 'Last sync ', style: 'at' } },
    });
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
      status: { dot: 'wait' },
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
      // A cancelled subscription, most likely: taking it out leads
      disconnect: { remove: { first: true } },
      id: 'netflix',
      pill: { tone: 'warning', word: 'Needs you' },
      state: 'signed-out',
      status: { dot: 'none', strong: false },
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
    expect(body.opens).toBe('netflix');
    expect(card).toMatchObject({
      connect: 'Connect again',
      pill: { tone: 'warning', word: 'Needs you' },
      signIn: { words: { title: 'Connect Netflix' } },
      state: 'on',
      status: { strong: false, text: 'Sync stopped · last full sync ' },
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
      pill: { tone: 'warning', word: 'Sync stopped' },
      signIn: null,
      status: { dot: 'receiving', text: 'Sync stopped · last full sync ' },
      surface: 'connected',
    });
    await expectContract('connections', 'stopped', body);
  });

  it('ends the Settings line with Plex’s last scrobble when Plex alone is receiving', async () => {
    const received = Date.UTC(2026, 10, 12, 21, 14);
    answerLinks([], {
      connected: true,
      lastReceivedAt: received,
      paused: false,
      urlWorks: true,
    } as WebhookStatus);
    const body = await (await read()).json();
    expect(body.summary).toBe('Plex receiving');
    expect(body.summaryAt).toEqual({
      at: received,
      prefix: 'Plex receiving · ',
      style: 'time-first',
    });
    await expectContract('connections', 'plex-receiving', body);
  });

  it('leaves Plex out of the line when its status doesn’t answer, and still answers', async () => {
    answerLinks([netflix()], 'down');
    const res = await read();
    expect(res.status).toBe(200);
    expect((await res.json()).summary).toBe('Netflix connected');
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
