import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  answerApiReads,
  appRequest,
  useStubApi,
  verifyStubToken,
} from '../../../_lib/testing/appCall';
import { expectContract } from '../../../_lib/testing/contract';

// after `appCall`: the fixtures' image URLs are fixed when first evaluated
const [{ settingsOf }, { VIEWERS }] = await Promise.all([
  import('../../../../../../../e2e/stub-api/fixtures/settings/store.ts'),
  import('../../../../../../../e2e/stub-api/fixtures/show/store.ts'),
]);

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');
const services = await import('../route');

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

const LAST_SYNC = Date.UTC(2026, 10, 11, 21, 14);

/** One of the viewer's links, as the API's one list has it */
const link = (facts: Record<string, unknown>) => ({
  lastSyncedAt: LAST_SYNC,
  profileName: null,
  status: 'ok',
  sync: null,
  unresolvedCount: 0,
  ...facts,
});

/** rae's rows, from a phone in the United Kingdom */
const read = () =>
  GET(
    appRequest('/me/watch-providers/sync?region=GB', {
      viewer: VIEWERS.rae.id,
    }),
    undefined,
  );

/** rae's links in the API's one list, Plex receiving, and Plex among her services */
const readLinked = async (
  connections: ReadonlyArray<Record<string, unknown>> | 'down',
): Promise<Response> => {
  const state = settingsOf(VIEWERS.rae.id);
  if (!state) {
    throw new Error('rae has no settings state');
  }
  const before = state.user;
  state.user = {
    ...before,
    watchProviders: [
      ...(before.watchProviders ?? []),
      {
        id: 538,
        logo: 'https://assets.test/img/plex.png',
        logoPath: '/plex.png',
        name: 'Plex',
      },
    ],
  };
  answerApiReads([/^\/me\/connections$/, /^\/webhook\//], ({ pathname }) => {
    if (pathname === '/webhook/type/plex/status') {
      return Response.json({
        connected: true,
        lastReceivedAt: LAST_SYNC,
        paused: false,
        urlWorks: true,
      });
    }
    return connections === 'down'
      ? Response.json({ message: 'down' }, { status: 503 })
      : Response.json({ connections });
  });
  try {
    return await read();
  } finally {
    state.user = before;
  }
};

describe('GET /api/app/me/watch-providers/sync', () => {
  it('gives each service that can sync its row: Connect to sync beside × while it isn’t linked, nothing for one that can’t', async () => {
    const res = await read();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    const body = await res.json();
    expect(body.note).toEqual({
      lead: 'Connected services stay in your list while they sync. To remove one, disconnect it in',
      link: 'connected apps',
    });
    expect(body.rows.find((row: { id: number }) => row.id === 8)).toEqual({
      card: 'netflix',
      connect: 'Connect to sync',
      id: 8,
      line: null,
      manage: null,
      removable: true,
    });
    // ITVX (41) can't sync: a plain row
    expect(body.rows.some((row: { id: number }) => row.id === 41)).toBe(false);
    // the region's too, so one just added has its row
    expect(body.rows.some((row: { id: number }) => row.id === 582)).toBe(true);
    await expectContract('settings-services-sync', 'member', body);
  });

  it('words a linked service’s line as its pass’s status, ↗ to its card in place of ×; Plex keeps ×', async () => {
    const res = await readLinked([
      link({ profileName: 'Robin', service: 'netflix' }),
      link({ service: 'bbc', status: 'signed-out' }),
      link({ lastSyncedAt: LAST_SYNC, service: 'disney', sync: null }),
      link({
        lastSyncedAt: null,
        service: 'prime',
        sync: {
          error: null,
          films: 0,
          finishedAt: null,
          nightly: false,
          notThisShow: 0,
          requestedAt: LAST_SYNC,
          series: 0,
          since: null,
          skipped: 0,
          stalled: false,
          state: 'running',
          unresolved: 0,
          unresolvedOverflow: 0,
          written: 0,
        },
      }),
    ]);
    expect(res.status).toBe(200);
    const body = await res.json();
    const row = (id: number) =>
      body.rows.find((one: { id: number }) => one.id === id);
    // the pass's words: its last sync on the phone's clock, then the profile
    expect(row(8)).toEqual({
      card: 'netflix',
      connect: null,
      id: 8,
      line: {
        brand: '#e50914',
        danger: false,
        dot: 'receiving',
        moment: { at: LAST_SYNC, prefix: '', style: 'day' },
        tail: ' · Robin',
        text: 'Last sync ',
      },
      manage: 'Manage Netflix in Connected apps',
      removable: false,
    });
    // signed out: the pass's fault dot, the line a problem
    expect(row(38).line).toMatchObject({
      danger: true,
      dot: 'need',
      moment: null,
      text: 'Signed out · reconnect',
    });
    // a manual sync: when it last synced, never Syncing
    expect(row(337).line).toMatchObject({
      dot: 'receiving',
      moment: { at: LAST_SYNC, prefix: '', style: 'day' },
      tail: '',
      text: 'Last synced ',
    });
    // a first sync under way pulses, as on its pass
    const prime = body.rows.find(
      (one: { card: string }) => one.card === 'prime',
    );
    expect(prime.line).toMatchObject({
      danger: false,
      dot: 'running',
      text: 'Syncing your Prime Video history now…',
    });
    expect(row(538)).toMatchObject({
      card: 'plex',
      connect: null,
      line: {
        dot: 'receiving',
        moment: { at: LAST_SYNC, prefix: '', style: 'day' },
        text: 'Receiving · last scrobble ',
      },
      manage: 'Manage Plex in Connected apps',
      removable: true,
    });
    // Apple TV+ isn't in the list: not linked
    expect(row(350)).toMatchObject({ connect: 'Connect to sync', line: null });
    await expectContract('settings-services-sync', 'synced', body);
  });

  it('leaves the rows plain when the links can’t be read, and still answers', async () => {
    const res = await readLinked('down');
    expect(res.status).toBe(200);
    const { rows } = await res.json();
    expect(rows.map((row: { card: string }) => row.card)).toEqual(['plex']);
  });

  it('401s signed out', async () => {
    const res = await GET(
      appRequest('/me/watch-providers/sync', { viewer: null }),
      undefined,
    );
    expect(res.status).toBe(401);
  });
});

// The welcome's services step reads this answer: it must never wait on the
// viewer's links, which only Streaming services' rows need
describe('GET /api/app/me/watch-providers never reads the viewer’s links', () => {
  it('answers without asking the API for links or Plex', async () => {
    const asked: string[] = [];
    answerApiReads([/^\/me\/connections/, /^\/webhook\//], ({ pathname }) => {
      asked.push(pathname);
      return Response.json({ connections: [] });
    });
    const res = await services.GET(
      appRequest('/me/watch-providers?region=GB', { viewer: VIEWERS.rae.id }),
      undefined,
    );
    expect(res.status).toBe(200);
    expect(asked).toEqual([]);
  });
});
