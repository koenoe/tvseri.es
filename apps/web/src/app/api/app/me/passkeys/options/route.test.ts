import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  useStubApi,
  verifyStubToken,
} from '../../../_lib/testing/appCall';
import { expectContract } from '../../../_lib/testing/contract';

// after `appCall`: the fixtures' image URLs are fixed when first evaluated
const [{ VIEWERS }, { resetPasskeys, setPasskeys }] = await Promise.all([
  import('../../../../../../../e2e/stub-api/fixtures/show/store.ts'),
  import('../../../../../../../e2e/stub-api/fixtures/settings/passkeys.ts'),
]);

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { POST } = await import('./route');

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
  resetPasskeys();
});

const b64url = (text: string) => Buffer.from(text).toString('base64url');

const start = (viewer: string) =>
  POST(
    appRequest('/me/passkeys/options', { method: 'POST', viewer }),
    undefined,
  );

describe('POST /api/app/me/passkeys/options', () => {
  it('answers what the platform provider needs, the account’s passkeys excluded', async () => {
    const res = await start(VIEWERS.alex.id);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    const body = await res.json();
    expect(body).toEqual({
      challenge: b64url(`stub-passkey-challenge-${VIEWERS.alex.id}`),
      excludeCredentialIds: [
        b64url('stub-passkey-alex-mac'),
        b64url('stub-passkey-alex-iphone'),
      ],
      rpId: 'localhost',
      userId: b64url(VIEWERS.alex.id),
      userName: 'alex@example.com',
    });
    await expectContract('passkey-creation', 'options', body);
  });

  it('is PasskeyLimit once the account has its ten', async () => {
    setPasskeys(
      VIEWERS.rae.id,
      Array.from({ length: 10 }, (_, index) => ({
        createdAt: '2026-11-01T10:00:00.000Z',
        id: b64url(`rae-${index}`),
        lastUsedAt: null,
        name: 'Passkey',
        transports: [],
      })),
    );
    const res = await start(VIEWERS.rae.id);
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body).toEqual({ error: 'PasskeyLimit' });
    await expectContract('error', 'passkey-limit', body);
  });

  it('is ReauthRequired for a session that signed in too long ago', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation(async (input, init) =>
      new URL(String(input)).pathname === '/me/passkeys/options'
        ? Response.json({ message: 'ReauthRequired' }, { status: 403 })
        : (stub?.(input, init) ?? Promise.reject(new Error('no stub'))),
    );
    const res = await start(VIEWERS.rae.id);
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body).toEqual({ error: 'ReauthRequired' });
    await expectContract('error', 'reauth-required', body);
  });

  it('is Failed when the options name no relying party', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const res = await (stub?.(input, init) ??
        Promise.reject(new Error('no stub')));
      if (new URL(String(input)).pathname !== '/me/passkeys/options') {
        return res;
      }
      const { rp, ...rest } = await res.json();
      return Response.json({ ...rest, rp: { name: rp.name } });
    });
    const res = await start(VIEWERS.rae.id);
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });
});
