import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  answerApiReads,
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../../../_lib/testing/appCall';
import { expectContract } from '../../../../../_lib/testing/contract';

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

const PATH = '/me/connections/netflix/unresolved/dismiss-all';

const skipAll = (body: unknown, service = 'netflix') =>
  POST(
    appRequest(`/me/connections/${service}/review/dismiss-all`, {
      body: JSON.stringify(body),
      method: 'POST',
    }),
    paramsOf({ service }),
  );

const answerSkipAll = (answer: Response) => {
  const asked: string[] = [];
  answerApiReads([PATH], ({ method, query }) => {
    asked.push(`${method} ${query}`);
    return answer.clone();
  });
  return asked;
};

describe('POST /api/app/me/connections/:service/review/dismiss-all', () => {
  it('closes the group’s entries, the ones not loaded yet too, with the web’s toast', async () => {
    const asked = answerSkipAll(Response.json({ closed: 12 }));
    const res = await skipAll({ group: 'not-found' });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(asked).toEqual(['POST group=not-found']);
    expect(body).toEqual({ closed: 12, toast: 'Skipped 12 entries' });
    await expectContract('connection-review-dismiss-all', 'skipped', body);
  });

  it('passes AccountGone through, and a failure as one', async () => {
    answerSkipAll(Response.json({ message: 'AccountGone' }, { status: 401 }));
    const gone = await skipAll({ group: 'ambiguous' });
    expect(gone.status).toBe(401);
    expect(await gone.json()).toEqual({ error: 'AccountGone' });
    answerSkipAll(Response.json({ message: 'down' }, { status: 503 }));
    expect((await skipAll({ group: 'ambiguous' })).status).toBe(502);
  });

  it('refuses a group that isn’t one (never all of them), without calling the API', async () => {
    const asked = answerSkipAll(Response.json({ closed: 1 }));
    expect((await skipAll({})).status).toBe(400);
    expect((await skipAll({ group: 'everything' })).status).toBe(400);
    expect((await skipAll({ group: 'ambiguous' }, 'hulu')).status).toBe(404);
    expect(asked).toEqual([]);
  });
});
