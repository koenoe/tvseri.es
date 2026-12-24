import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  accountGone,
  answerApiReads,
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../_lib/testing/appCall';
import { expectContract } from '../../../_lib/testing/contract';

// after `appCall`: the fixtures' image URLs are fixed when first evaluated
const [{ VIEWERS }, { resetPasskeys }] = await Promise.all([
  import('../../../../../../../e2e/stub-api/fixtures/show/store.ts'),
  import('../../../../../../../e2e/stub-api/fixtures/settings/passkeys.ts'),
]);

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { DELETE, PATCH } = await import('./route');

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
  resetPasskeys();
});

const b64url = (text: string) => Buffer.from(text).toString('base64url');
const MAC = b64url('stub-passkey-alex-mac');
const IPHONE = b64url('stub-passkey-alex-iphone');

const rename = (id: string, body: string) =>
  PATCH(
    appRequest(`/me/passkeys/${id}`, {
      body,
      method: 'PATCH',
      viewer: VIEWERS.alex.id,
    }),
    paramsOf({ id }),
  );

const remove = (id: string) =>
  DELETE(
    appRequest(`/me/passkeys/${id}`, {
      method: 'DELETE',
      viewer: VIEWERS.alex.id,
    }),
    paramsOf({ id }),
  );

describe('PATCH /api/app/me/passkeys/[id]', () => {
  it('renames it, trimmed, answering the list', async () => {
    const res = await rename(MAC, JSON.stringify({ name: '  Work Mac ' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.passkeys.map((p: { name: string }) => p.name)).toEqual([
      'Work Mac',
      'iPhone',
    ]);
    await expectContract('passkeys', 'renamed', body);
  });

  it.each([
    ['an empty name', '{"name":" "}'],
    ['a name over 50 characters', JSON.stringify({ name: 'x'.repeat(51) })],
    ['no name', '{}'],
    ['a body that is no JSON', '{'],
  ])('refuses %s with InvalidRequest', async (_, body) => {
    const res = await rename(MAC, body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'InvalidRequest' });
  });

  it('is NotFound for a passkey the account doesn’t have', async () => {
    const res = await rename(b64url('gone'), '{"name":"Mac"}');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'NotFound' });
  });
});

it.each([
  ['rename', () => rename(MAC, '{"name":"Mac"}')],
  ['remove', () => remove(MAC)],
])('a gone account’s %s is the sign-out', async (_, ask) => {
  answerApiReads([/^\/me\/passkeys\//], accountGone);
  const res = await ask();
  expect(res.status).toBe(401);
  expect(await res.json()).toEqual({ error: 'AccountGone' });
});

describe('DELETE /api/app/me/passkeys/[id]', () => {
  it('removes it, answering the list', async () => {
    const res = await remove(MAC);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.passkeys.map((p: { id: string }) => p.id)).toEqual([IPHONE]);
    await expectContract('passkeys', 'removed', body);
  });

  it('is NotFound for a passkey already removed', async () => {
    await remove(MAC);
    const res = await remove(MAC);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'NotFound' });
  });
});
