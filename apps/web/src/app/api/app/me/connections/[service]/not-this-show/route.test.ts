import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  answerApiReads,
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../../_lib/testing/appCall';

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

const { DELETE } = await import('./route');

const forget = (service: string, query: string) =>
  DELETE(
    appRequest(`/me/connections/${service}/not-this-show${query}`, {
      method: 'DELETE',
    }),
    paramsOf({ service }),
  );

const PATH = '/me/connections/netflix/not-this-show';

describe('DELETE /api/app/me/connections/:service/not-this-show', () => {
  it('forgets one: the next sync may match that title again', async () => {
    const asked: string[] = [];
    answerApiReads([PATH], ({ method, pathname, query }) => {
      asked.push(`${method} ${pathname}?${query}`);
      return new Response(null, { status: 204 });
    });
    const res = await forget('netflix', '?seriesId=1399&title=task');
    expect(res.status).toBe(204);
    expect(asked).toEqual([`DELETE ${PATH}?seriesId=1399&title=task`]);
  });

  it('passes AccountGone through as the sign-out', async () => {
    answerApiReads([PATH], () =>
      Response.json({ message: 'AccountGone' }, { status: 401 }),
    );
    const res = await forget('netflix', '?seriesId=1399&title=task');
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'AccountGone' });
  });

  it('refuses a title or series that isn’t one, without calling the API', async () => {
    const asked: string[] = [];
    answerApiReads([PATH], ({ pathname }) => {
      asked.push(pathname);
      return new Response(null, { status: 204 });
    });
    expect((await forget('netflix', '?seriesId=0&title=task')).status).toBe(
      400,
    );
    expect((await forget('netflix', '?seriesId=1399')).status).toBe(400);
    expect((await forget('netflix', '?seriesId=1399&title=a%23b')).status).toBe(
      400,
    );
    expect((await forget('hulu', '?seriesId=1399&title=task')).status).toBe(
      404,
    );
    expect(asked).toEqual([]);
  });
});
