import {
  CONNECTION_SERVICES,
  type ConnectionService,
  type ConnectionStatus,
} from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sinceScope } from '@/lib/connections/syncScope';

import {
  answerApiReads,
  appRequest,
  failApiReads,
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

/** The statuses as the API gives them; a service left out stays not connected */
const answerStatuses = (
  statuses: Partial<Record<ConnectionService, ConnectionStatus>>,
) =>
  answerApiReads([/^\/me\/connections\/[a-z]+$/], ({ pathname }) => {
    const service = pathname.split('/').at(-1) as ConnectionService;
    return Response.json(
      statuses[service] ?? {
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
      },
    );
  });

describe('GET /api/app/me/connections', () => {
  it('answers the page: every service’s card, none connected, in the member’s order', async () => {
    const res = await read();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    const body = await res.json();

    expect(body.lede).toBe(
      'Your streaming services mark episodes watched here.',
    );
    expect(body.services).toHaveLength(CONNECTION_SERVICES.length);
    // The stub member's services, in their order (Netflix, Disney+, Apple TV,
    // Paramount+), then the rest in the page's own
    expect(body.services.map((service: { id: string }) => service.id)).toEqual([
      'netflix',
      'disney',
      'appletv',
      'paramount',
      'prime',
      'hbomax',
      'bbc',
    ]);
    expect(body.more).toBe(4);
    expect(body.summary).toBe('Netflix, Prime Video and more');
    const netflix = body.services[0];
    expect(netflix.state).toBe('none');
    expect(netflix.pill).toBeNull();
    expect(netflix.statusText).toBe('Not connected');
    expect(netflix.syncLine).toEqual({
      counts: [],
      lead: 'No sync has run yet.',
    });
    expect(netflix.syncNow).toBe(false);
    expect(netflix.steps[0]).toBe(
      'Press Connect, then sign in to Netflix in the page that opens.',
    );
    expect(netflix.steps.join(' ')).not.toMatch(/extension|Chrome/);
    expect(netflix.logo).toMatch(/^https:\/\/image\.tmdb\.org\/t\/p\/w154\//);
    // Nothing to act on while nothing is connected: no card opens on
    // arrival, and How far back isn't asked
    expect(body.needingYou).toBeNull();
    expect(netflix.scope).toBeNull();
    await expectContract('connections', 'none', body);
  });

  it('words each linked card as the web’s panel does, problems first', async () => {
    const now = Date.now();
    const run = (
      overrides: Partial<ConnectionStatus['sync']>,
    ): ConnectionStatus['sync'] => ({
      error: null,
      films: 0,
      finishedAt: now - 3_590_000,
      notThisShow: 0,
      requestedAt: now - 3_600_000,
      since: null,
      skipped: 1203,
      stalled: false,
      state: 'ok',
      unresolved: 0,
      unresolvedOverflow: 0,
      written: 37,
      ...overrides,
    });
    answerStatuses({
      // The service signed it out: a problem, so first
      bbc: {
        connected: true,
        lastSyncedAt: now - 86_400_000,
        latest: null,
        profileName: null,
        recent: [],
        resumeFrom: null,
        status: 'signed-out',
        sync: run({
          error: 'signed-out',
          finishedAt: null,
          state: 'failed',
          written: 0,
        }),
        total: 12,
        unresolvedCount: 0,
        week: [],
      },
      // Linked, its first sync not started: a manual-sync service, syncing soon again
      disney: {
        connected: true,
        lastSyncedAt: now - 300_000,
        latest: null,
        profileName: 'Mickey',
        recent: [],
        resumeFrom: null,
        status: 'ok',
        sync: run({ since: now - 90 * 86_400_000 }),
        total: null,
        unresolvedCount: 0,
        week: [],
      },
      // Its last run stopped, and two entries wait for review
      hbomax: {
        connected: true,
        lastSyncedAt: now - 2 * 86_400_000,
        latest: null,
        profileName: null,
        recent: [],
        resumeFrom: null,
        status: 'ok',
        sync: run({
          error: 'changed',
          finishedAt: null,
          state: 'failed',
          unresolved: 2,
          unresolvedOverflow: 1,
          written: 0,
        }),
        total: 900,
        unresolvedCount: 2,
        week: [],
      },
      // Live: the brand's dot, white, its last sync as a moment
      netflix: {
        connected: true,
        lastSyncedAt: now - 3_600_000,
        latest: {
          episodeTitle: 'Chapters',
          title: 'The Bear',
          watchedAt: now - 7_200_000,
        },
        profileName: 'Robin',
        recent: [],
        resumeFrom: null,
        status: 'ok',
        sync: run({}),
        total: 5341,
        unresolvedCount: 0,
        week: [],
      },
      // Still linked, still waiting for its first sync: asks how far back
      paramount: {
        connected: true,
        lastSyncedAt: null,
        latest: {
          episodeTitle: null,
          title: 'Star Trek: Discovery',
          watchedAt: now - 1000,
        },
        profileName: 'Avery',
        recent: [],
        resumeFrom: now - 10 * 86_400_000,
        status: 'ok',
        sync: null,
        total: null,
        unresolvedCount: 0,
        week: [],
      },
    });

    const body = await (await read()).json();
    const card = (id: string) =>
      body.services.find((service: { id: string }) => service.id === id);

    // Problems first (a sign-out, a stopped sync) in the page's order, then
    // linked apps in the member's, then the member's unlinked ones, the rest
    expect(body.services.map((service: { id: string }) => service.id)).toEqual([
      'hbomax',
      'bbc',
      'netflix',
      'disney',
      'paramount',
      'appletv',
      'prime',
    ]);
    expect(body.more).toBe(6);
    // `broken` outranks the count: the first problem, as the web's menu says it
    expect(body.summary).toBe('HBO Max sync stopped · +1 more');

    expect(card('netflix')).toMatchObject({
      connected: true,
      dot: 'receiving',
      manualSync: false,
      pill: 'connected',
      state: 'on',
      statusAt: now - 3_600_000,
      statusStrong: true,
      statusText: 'Syncing · Robin · last sync ',
      stopped: false,
      syncLine: {
        counts: [
          { count: 37, words: 'new episodes' },
          { count: 1203, words: 'already watched' },
        ],
        lead: null,
      },
      syncNow: false,
    });
    expect(card('bbc')).toMatchObject({
      dot: 'none',
      pill: 'needs-you',
      state: 'signed-out',
      statusAt: null,
      statusStrong: false,
      statusText: 'Signed out · reconnect',
      // The reconnect block says it: the line stays quiet (an empty lead)
      syncLine: { counts: [], lead: '' },
      syncNow: false,
    });
    expect(card('bbc').reconnect).toBe(
      'BBC iPlayer signed this connection out, so your viewing has stopped syncing. Press Connect again, then sign in on bbc.co.uk/iplayer.',
    );
    expect(card('disney')).toMatchObject({
      againAt: now + 600_000 - 300_000,
      dot: 'receiving',
      manualSync: true,
      state: 'on',
      statusText: 'Mickey · last synced ',
      syncNow: true,
    });
    expect(card('disney').syncLine).toEqual({
      counts: [
        { count: 37, words: 'new episodes' },
        { count: 1203, words: 'already watched' },
      ],
      lead: null,
    });
    expect(card('hbomax')).toMatchObject({
      dot: 'receiving',
      pill: 'sync-stopped',
      state: 'on',
      statusStrong: false,
      statusText: 'Sync stopped · last full sync ',
      stopped: true,
      toReview: 3,
    });
    expect(card('hbomax').syncLine.lead).toBe(
      'HBO Max changed how it lists your viewing, so the sync stopped. Nothing to do on your side: it picks up once that’s fixed.',
    );
    expect(card('paramount')).toMatchObject({
      asksScope: true,
      dot: 'wait',
      pill: null,
      resumeFrom: now - 10 * 86_400_000,
      state: 'wait',
      // The profile, as the web's line names it after the state
      statusText: 'Waiting for the first sync · Avery',
      syncNow: true,
    });
    // How far back's quick days and lines, as the web's page asks them from
    // where the last sync reached; asked only of a first sync yet to start
    expect(card('paramount').scope).toEqual(sinceScope(now - 10 * 86_400_000));
    expect(card('netflix').scope).toBeNull();
    // The card that opens on arrival when no link asked for one: the first
    // the viewer has to act on, as the web's page opens it (HBO Max's sync
    // stopped, before BBC's sign-out in the services' own order)
    expect(body.needingYou).toBe('hbomax');
    await expectContract('connections', 'linked', body);
  });

  it('fails whole when a status didn’t load: no card claims "Not connected"', async () => {
    failApiReads('/me/connections/netflix');
    const res = await read();
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });

  it('401s signed out', async () => {
    expect(
      (await GET(appRequest('/me/connections', { viewer: null }), undefined))
        .status,
    ).toBe(401);
  });
});
