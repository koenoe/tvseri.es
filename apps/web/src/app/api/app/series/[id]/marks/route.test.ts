import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../_lib/testing/appCall';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
  revalidateTag: () => undefined,
}));

const { POST } = await import('./route');
const history = await import('../history/route');

const post = (id: string, body: unknown, viewer?: string | null) =>
  POST(
    appRequest(`/series/${id}/marks`, {
      body: JSON.stringify(body),
      method: 'POST',
      viewer,
    }),
    paramsOf({ id }),
  );

/** S02E06's restore as the history answer carries it */
const restoreOfS2E6 = async () => {
  const res = await history.GET(
    appRequest('/series/136315/history', {}),
    paramsOf({ id: '136315' }),
  );
  const body = await res.json();
  return body.seasons[1].episodes[5].restore;
};

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('POST /api/app/series/:id/marks', () => {
  it('marks and unmarks an episode and returns the refreshed series-me payload', async () => {
    const markRes = await post('136315', {
      episodes: [{ episodeNumber: 5, seasonNumber: 3, when: { kind: 'now' } }],
      kind: 'mark-episodes',
    });
    expect(markRes.status).toBe(200);
    const marked = await markRes.json();
    expect(marked.watchedCount).toBe(22);
    expect(marked.nextUp).toEqual({ episodeNumber: 6, seasonNumber: 3 });

    const unmarkRes = await post('136315', {
      episodes: [{ episodeNumber: 5, seasonNumber: 3 }],
      kind: 'unmark-episodes',
    });
    expect(unmarkRes.status).toBe(200);
    const unmarked = await unmarkRes.json();
    expect(unmarked.watchedCount).toBe(21);
    expect(unmarked.nextUp).toEqual({ episodeNumber: 5, seasonNumber: 3 });
  });

  it('puts an unmarked sync record back as it was from the restore the answer carried', async () => {
    // alex's S02E06 was written by a Netflix sync
    const restore = await restoreOfS2E6();
    expect(restore).toMatchObject({
      importId: expect.stringMatching(/^netflix-sync:/),
      provider: 'Netflix',
      source: 'netflix-sync',
    });
    const ref = { episodeNumber: 6, seasonNumber: 2 };
    const unmarkRes = await post('136315', {
      episodes: [ref],
      kind: 'unmark-episodes',
    });
    expect((await unmarkRes.json()).watchedCount).toBe(20);

    const restoreRes = await post('136315', {
      episodes: [{ ...ref, when: restore }],
      kind: 'mark-episodes',
    });
    expect(restoreRes.status).toBe(200);
    expect((await restoreRes.json()).watchedCount).toBe(21);
    expect(await restoreOfS2E6()).toEqual(restore);
  });

  it('toggles favourites and updates per-series preferences', async () => {
    const unfavRes = await post('136315', {
      kind: 'set-in-list',
      list: 'favorites',
      value: false,
    });
    expect(unfavRes.status).toBe(200);
    expect((await unfavRes.json()).lists.favourite).toBe(false);

    const stopRes = await post('136315', {
      kind: 'prefs',
      patch: { paused: 'stop' },
    });
    expect(stopRes.status).toBe(200);
    const stopped = await stopRes.json();
    expect(stopped.remote.stop.latched).toBe(true);
    expect(stopped.remote.stop.label).toBe('Watching again');
  });

  it('rejects invalid commands with 400 InvalidRequest', async () => {
    const res = await post('136315', { kind: 'nope' });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'InvalidRequest' });
  });

  it('is 401 signed out', async () => {
    const res = await post('136315', { kind: 'mark-next' }, null);
    expect(res.status).toBe(401);
  });
});
