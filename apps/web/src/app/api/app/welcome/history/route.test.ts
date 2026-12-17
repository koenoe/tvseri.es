import type {
  ConnectionStatus,
  ConnectionSummary,
  RecentScrobble,
  WatchProvider,
  WebhookStatus,
} from '@tvseri.es/schemas';
import { CONNECTION_PROVIDERS } from '@tvseri.es/utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  answerApiReads,
  appRequest,
  useStubApi,
  verifyStubToken,
} from '../../_lib/testing/appCall';
import { expectContract } from '../../_lib/testing/contract';

const [{ VIEWERS, reset }, { settingsOf }] = await Promise.all([
  import('../../../../../../e2e/stub-api/fixtures/show/store.ts'),
  import('../../../../../../e2e/stub-api/fixtures/settings/store.ts'),
]);

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

const nina = VIEWERS.nina.id;

const provider = (
  one: Readonly<{ id: number; logoPath: string; name: string }>,
): WatchProvider => ({
  ...one,
  logo: `https://image.tmdb.org/t/p/w92${one.logoPath}`,
});

/** Now TV: a service of hers that can't connect */
const NOW_TV = provider({ id: 39, logoPath: '/now.jpg', name: 'Now TV' });

/** Nina's services as the first step saved them */
const pick = (providers: ReadonlyArray<WatchProvider>) => {
  const settings = settingsOf(nina);
  if (settings) {
    settings.user = { ...settings.user, watchProviders: [...providers] };
  }
};

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
  reset('nina');
  vi.stubEnv('SITE_URL', 'https://www.tvseri.es');
  pick([]);
});

const NOT_CONNECTED = {
  connected: false,
  lastReceivedAt: null,
  paused: false,
  urlWorks: true,
} as WebhookStatus;

const LINKED_AT = Date.UTC(2026, 11, 20, 9, 30);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const summary = (
  service: ConnectionSummary['service'],
  overrides: Partial<ConnectionSummary> = {},
): ConnectionSummary => ({
  lastSyncedAt: null,
  profileName: 'Nina',
  service,
  status: 'ok',
  sync: null,
  unresolvedCount: 0,
  ...overrides,
});

const mark = (watchedAt: number): RecentScrobble => ({
  episodeNumber: 1,
  episodeTitle: 'System',
  seasonNumber: 1,
  seriesId: 136315,
  title: 'The Bear',
  watchedAt,
});

/** A linked service's own status: only its `recent` is read here */
const status = (recent: ReadonlyArray<RecentScrobble>): ConnectionStatus =>
  ({
    connected: true,
    lastSyncedAt: LINKED_AT,
    latest: recent[0] ?? null,
    profileName: 'Nina',
    recent: [...recent],
    resumeFrom: null,
    status: 'ok',
    sync: null,
    total: null,
    unresolvedCount: 0,
    week: [...recent],
  }) as unknown as ConnectionStatus;

/** The API's links, Plex, and each linked service's status; every read counted */
const answer = ({
  links = [],
  plex = NOT_CONNECTED,
  statuses = {},
}: Readonly<{
  links?: ReadonlyArray<ConnectionSummary>;
  plex?: WebhookStatus | 'down';
  statuses?: Readonly<Record<string, ConnectionStatus>>;
}> = {}) => {
  const asked: string[] = [];
  answerApiReads(
    [/^\/me\/connections(\/.*)?$/, '/webhook/type/plex/status'],
    ({ pathname }) => {
      asked.push(pathname);
      if (pathname === '/webhook/type/plex/status') {
        return plex === 'down'
          ? Response.json({ message: 'down' }, { status: 503 })
          : Response.json(plex);
      }
      if (pathname === '/me/connections') {
        return Response.json({ connections: links });
      }
      const one = statuses[pathname.replace('/me/connections/', '')];
      return one
        ? Response.json(one)
        : Response.json({ message: 'not asked' }, { status: 500 });
    },
  );
  return asked;
};

const read = () =>
  GET(appRequest('/welcome/history', { viewer: nina }), undefined);

describe('GET /api/app/welcome/history', () => {
  it('lays out the step for a member with nothing connected: her services first, never Disney+', async () => {
    pick([
      provider(CONNECTION_PROVIDERS.prime),
      NOW_TV,
      provider(CONNECTION_PROVIDERS.netflix),
      provider(CONNECTION_PROVIDERS.disney),
    ]);
    const asked = answer();
    const res = await read();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    // one read of her links and Plex's: nothing linked, no status read
    expect([...asked].sort()).toEqual([
      '/me/connections',
      '/webhook/type/plex/status',
    ]);
    const body = await res.json();
    const ids = body.cards.map(({ id }: { id: string }) => id);
    expect(ids.slice(0, 2)).toEqual(['prime', 'netflix']);
    expect(ids).not.toContain('disney');
    expect(body.cards[0]).toMatchObject({
      connect: 'Connect Prime Video',
      state: 'none',
    });
    expect(body.expand).toEqual({
      fewer: 'Fewer services',
      more: `More services · ${ids.length - 3}`,
    });
    expect(body.groups).toEqual({
      mediaServer: { note: 'Needs Plex Pass', title: 'Media server' },
      streaming: { title: 'Streaming services' },
    });
    expect(body.unconnectable).toBe(
      'Now TV can’t be connected yet. Mark what you watch there by hand in the steps before.',
    );
    expect(body.opens).toBeNull();
    expect(body.done).toBe(false);
    expect(body.plex).toMatchObject({ state: 'none' });
    expect(body.broughtIn).toEqual({ tiles: [], title: 'Brought in · 0' });
    expect(body.foot).toEqual({
      label: 'Skip to Home',
      line: null,
      primary: false,
    });
    await expectContract('welcome-history', 'nothing-linked', body);
  });

  it('opens a service just linked, waiting for its first sync', async () => {
    pick([provider(CONNECTION_PROVIDERS.netflix)]);
    answer({
      links: [summary('netflix')],
      statuses: { netflix: status([]) },
    });
    const body = await (await read()).json();
    expect(body.opens).toBe('netflix');
    // How far back and Sync now are on its card
    expect(body.cards[0].scope?.words.title).toBe('How far back');
    expect(body.unconnectable).toBeNull();
    // Sync now still leads: leaving is the quiet choice
    expect(body.foot).toEqual({
      label: 'Go to Home',
      line: 'Nothing comes in until Sync now.',
      primary: false,
    });
    await expectContract('welcome-history', 'just-linked', body);
  });

  it('brings in the series a sync wrote, newest first, each once, with its poster', async () => {
    pick([
      provider(CONNECTION_PROVIDERS.netflix),
      provider(CONNECTION_PROVIDERS.prime),
    ]);
    const asked = answer({
      // Prime linked first, Netflix synced last
      links: [
        summary('netflix', {
          lastSyncedAt: LINKED_AT,
          linkedAt: LINKED_AT - 2 * DAY,
        }),
        summary('prime', {
          lastSyncedAt: LINKED_AT - HOUR,
          linkedAt: LINKED_AT - 5 * DAY,
        }),
      ],
      statuses: {
        netflix: status([mark(LINKED_AT - 1000), mark(LINKED_AT - 2000)]),
        prime: status([mark(LINKED_AT - 3000)]),
      },
    });
    const body = await (await read()).json();
    expect(asked).toEqual(
      expect.arrayContaining([
        '/me/connections/netflix',
        '/me/connections/prime',
      ]),
    );
    expect(body.opens).toBeNull();
    expect(body.broughtIn.title).toBe('Brought in · 1');
    expect(body.broughtIn.tiles).toHaveLength(1);
    expect(body.broughtIn.tiles[0]).toMatchObject({ seriesId: 136315 });
    // Nothing left to press: Go to Home leads
    expect(body.foot).toEqual({
      label: 'Go to Home',
      line: 'Your history keeps coming in.',
      primary: true,
    });
    expect(body.cards[0].lastWatched).toMatchObject({ seriesId: 136315 });
    // The stack: as they were linked, the newest sync in front; the cards
    // keep the services' order
    expect(body.wallet).toEqual({
      front: 'netflix',
      order: ['prime', 'netflix'],
    });
    expect(body.cards.slice(0, 2).map(({ id }: { id: string }) => id)).toEqual([
      'netflix',
      'prime',
    ]);
    await expectContract('welcome-history', 'brought-in', body);
  });

  it('keeps Sync now leading after a first sync failed: nothing comes in yet', async () => {
    pick([provider(CONNECTION_PROVIDERS.netflix)]);
    answer({
      links: [
        summary('netflix', {
          sync: {
            error: 'failed',
            films: 0,
            finishedAt: LINKED_AT,
            nightly: false,
            notThisShow: 0,
            requestedAt: LINKED_AT,
            skipped: 0,
            stalled: false,
            state: 'failed',
            unresolved: 0,
            unresolvedOverflow: 0,
            written: 0,
          },
        }),
      ],
      statuses: { netflix: status([]) },
    });
    expect((await (await read()).json()).foot).toEqual({
      label: 'Go to Home',
      line: 'Nothing comes in until Sync now.',
      primary: false,
    });
  });

  it('says her history keeps coming in once Plex alone is connected', async () => {
    answer({
      plex: {
        connected: true,
        createdAt: '2026-11-01T10:00:00.000Z',
        lastAccount: null,
        lastReceivedAt: null,
        onlyAccount: null,
        paused: false,
        recent: [],
        urlWorks: true,
        week: [],
      } as WebhookStatus,
    });
    expect((await (await read()).json()).foot).toEqual({
      label: 'Go to Home',
      line: 'Your history keeps coming in.',
      primary: true,
    });
  });

  it('is done once the setup says her history keeps itself, as the web’s Done', async () => {
    pick([provider(CONNECTION_PROVIDERS.netflix)]);
    answer({
      links: [summary('netflix', { lastSyncedAt: LINKED_AT })],
      statuses: { netflix: status([]) },
    });
    // stacked on the reads above: only the setup answers differently
    answerApiReads(['/me/setup'], () =>
      Response.json({
        doneCount: 3,
        hidden: true,
        parts: {
          history: true,
          services: true,
          username: false,
          watched: false,
          watching: true,
        },
        welcomeSeen: true,
      }),
    );
    expect((await (await read()).json()).done).toBe(true);
  });

  it('is not done when the setup can’t be read: the step still offers to connect', async () => {
    answer();
    answerApiReads(['/me/setup'], () =>
      Response.json({ message: 'down' }, { status: 503 }),
    );
    const res = await read();
    expect(res.status).toBe(200);
    expect((await res.json()).done).toBe(false);
  });

  it('still answers when a linked service’s status or Plex’s doesn’t: nothing brought in, no Plex card', async () => {
    pick([provider(CONNECTION_PROVIDERS.netflix)]);
    answer({
      links: [summary('netflix', { lastSyncedAt: LINKED_AT })],
      plex: 'down',
    });
    const res = await read();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.plex).toBeNull();
    expect(body.broughtIn.tiles).toEqual([]);
    await expectContract('welcome-history', 'plex-unread', body);
  });

  it('fails the read when her links don’t answer, rather than call a card not connected', async () => {
    answerApiReads(['/me/connections'], () =>
      Response.json({ message: 'down' }, { status: 503 }),
    );
    expect((await read()).status).toBe(502);
  });

  it('passes AccountGone through', async () => {
    answerApiReads(['/me/connections'], () =>
      Response.json({ message: 'AccountGone' }, { status: 401 }),
    );
    const res = await read();
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'AccountGone' });
  });
});
