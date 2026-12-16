import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  answerApiReads,
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../../_lib/testing/appCall';
import { expectContract } from '../../../../_lib/testing/contract';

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

const { POST } = await import('./route');

const SINCE = Date.UTC(2026, 7, 19);

const syncNow = (service: string, body: unknown, viewer?: string | null) =>
  POST(
    appRequest(`/me/connections/${service}/sync`, {
      body: JSON.stringify(body),
      method: 'POST',
      ...(viewer !== undefined && { viewer }),
    }),
    paramsOf({ service }),
  );

/** The API's answer of Sync now, and what was posted to it */
const answerSync = (answer: () => Response) => {
  const posted: Array<
    Readonly<{ authorization: string | null; body: unknown; pathname: string }>
  > = [];
  answerApiReads(
    [/^\/me\/connections\/[a-z]+\/sync$/],
    ({ body, headers, pathname }) => {
      posted.push({
        authorization: headers.get('authorization'),
        body,
        pathname,
      });
      return answer();
    },
  );
  return posted;
};

const QUEUED = () => Response.json({ state: 'queued' }, { status: 202 });

describe('POST /api/app/me/connections/:service/sync', () => {
  it('queues the first sync from the day the member chose, by their own token', async () => {
    const posted = answerSync(QUEUED);
    const res = await syncNow('netflix', { since: SINCE });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ state: 'queued' });
    expect(posted).toEqual([
      {
        authorization: expect.stringMatching(/^Bearer /),
        body: { since: SINCE },
        pathname: '/me/connections/netflix/sync',
      },
    ]);
    await expectContract('connections-sync', 'queued', body);
  });

  it('passes Everything on as no day, and a later Sync now with no body, as the web’s', async () => {
    const posted = answerSync(QUEUED);
    await syncNow('netflix', { since: null });
    await syncNow('netflix', {});
    expect(posted.map(({ body }) => body)).toEqual([
      { since: null },
      undefined,
    ]);
  });

  it('answers a sync already running as what was asked for', async () => {
    answerSync(() =>
      Response.json({ message: 'A sync is already running' }, { status: 409 }),
    );
    const body = await (await syncNow('netflix', { since: SINCE })).json();
    expect(body).toEqual({ state: 'running' });
    await expectContract('connections-sync', 'running', body);
  });

  it('passes AccountGone through, so the app signs out', async () => {
    answerSync(() =>
      Response.json({ message: 'AccountGone' }, { status: 401 }),
    );
    const res = await syncNow('netflix', { since: SINCE });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'AccountGone' });
  });

  it('is a failed request when the API refuses or is down', async () => {
    answerSync(() => Response.json({ message: 'nightly' }, { status: 403 }));
    expect((await syncNow('netflix', {})).status).toBe(502);
    answerSync(() => Response.json({ message: 'down' }, { status: 503 }));
    expect((await syncNow('netflix', {})).status).toBe(502);
  });

  it('never reaches the API without a valid token, for a manual-sync service, or with a body it can’t read', async () => {
    const posted = answerSync(QUEUED);
    expect((await syncNow('netflix', {}, null)).status).toBe(401);
    expect((await syncNow('disney', {})).status).toBe(404);
    expect((await syncNow('nope', {})).status).toBe(404);
    expect((await syncNow('netflix', { since: 'soon' })).status).toBe(400);
    expect((await syncNow('netflix', { since: SINCE, x: 1 })).status).toBe(400);
    expect(posted).toEqual([]);
  });
});
