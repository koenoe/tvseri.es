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

const PATH = '/me/connections/netflix/unresolved/dismiss';

const dismiss = (body: unknown, service = 'netflix') =>
  POST(
    appRequest(`/me/connections/${service}/review/dismiss`, {
      body: JSON.stringify(body),
      method: 'POST',
    }),
    paramsOf({ service }),
  );

/** The API's dismiss, one answer per chunk in turn; the keys each posted */
const answerDismiss = (...answers: ReadonlyArray<Response>) => {
  const posted: Array<ReadonlyArray<string>> = [];
  answerApiReads([PATH], ({ body }) => {
    const { keys } = body as { keys: ReadonlyArray<string> };
    const answer = answers[posted.length] ?? answers.at(-1);
    posted.push(keys);
    return answer ? answer.clone() : Response.json({ closed: keys.length });
  });
  return posted;
};

const keys = (count: number) =>
  Array.from({ length: count }, (_, index) => String(9000 + index));

describe('POST /api/app/me/connections/:service/review/dismiss', () => {
  it('closes the item’s entries for good, with the web’s toast', async () => {
    const posted = answerDismiss();
    const res = await dismiss({
      keys: ['8102', '8106'],
      title: 'Kingdom of Dreams',
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(posted).toEqual([['8102', '8106']]);
    expect(body).toEqual({
      closed: ['8102', '8106'],
      failed: null,
      toast: 'Skipped Kingdom of Dreams',
    });
    await expectContract('connection-review-dismiss', 'skipped', body);
  });

  it('keeps what closed before a failure, and words the failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    answerDismiss(
      Response.json({ closed: 100 }),
      Response.json({ message: 'down' }, { status: 503 }),
    );
    const body = await (
      await dismiss({ keys: keys(150), title: 'Top Boy' })
    ).json();
    expect(body.closed).toEqual(keys(100));
    expect(body.failed).toBe('That didn’t save. Try again.');
    expect(body.toast).toBeNull();
    await expectContract('connection-review-dismiss', 'part-way', body);
  });

  it('answers a refused session as one however far it got', async () => {
    answerDismiss(
      Response.json({ closed: 100 }),
      Response.json({ message: 'AccountGone' }, { status: 401 }),
    );
    const res = await dismiss({ keys: keys(150), title: 'Top Boy' });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'AccountGone' });
  });

  it('is a failed write when nothing closed', async () => {
    answerDismiss(Response.json({ message: 'down' }, { status: 503 }));
    expect(
      (await dismiss({ keys: ['8102'], title: 'Kingdom of Dreams' })).status,
    ).toBe(502);
  });

  it('refuses keys or a title that aren’t ones, without calling the API', async () => {
    const posted = answerDismiss();
    expect(
      (await dismiss({ keys: [], title: 'Kingdom of Dreams' })).status,
    ).toBe(400);
    expect(
      (await dismiss({ keys: ['a#b'], title: 'Kingdom of Dreams' })).status,
    ).toBe(400);
    expect((await dismiss({ keys: ['8102'] })).status).toBe(400);
    expect((await dismiss({ keys: keys(501), title: 'x' })).status).toBe(400);
    expect(
      (await dismiss({ keys: ['8102'], title: 'Kingdom of Dreams' }, 'hulu'))
        .status,
    ).toBe(404);
    expect(posted).toEqual([]);
  });
});
