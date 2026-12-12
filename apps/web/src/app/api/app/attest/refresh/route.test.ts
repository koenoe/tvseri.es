import { describe, expect, it, vi } from 'vitest';

import { checkAppToken } from '../../_lib/integrity';
import {
  attestPost,
  ENFORCING,
  useAttestApi,
} from '../../_lib/testing/attestCall';

vi.mock('../../_lib/appConfig', () => ({
  readAppConfig: async () => ENFORCING,
}));

const { POST: challengeRoute } = await import('../challenge/route');
const { POST } = await import('./route');

const KEY_ID = `${'k'.repeat(43)}=`;
const ASSERTION = Buffer.from('assertion-bytes').toString('base64');

const challenge = async () =>
  (
    (await (
      await challengeRoute(attestPost('/attest/challenge', {}), undefined)
    ).json()) as { challenge: string }
  ).challenge;

const refresh = (body: unknown) =>
  POST(attestPost('/attest/refresh', body), undefined);

describe('POST /api/app/attest/refresh', () => {
  it('trades an assertion the API takes for a new app token, keeping the key’s environment', async () => {
    const calls = useAttestApi(() => Response.json({ env: 'development' }));
    const body = {
      assertion: ASSERTION,
      challenge: await challenge(),
      keyId: KEY_ID,
    };
    const res = await refresh(body);
    expect(res.status).toBe(200);
    const { token } = (await res.json()) as { token: string };
    expect(calls).toEqual([{ body, path: '/app-attest/assertions' }]);
    expect(await checkAppToken(new Headers({ 'x-app-token': token }))).toEqual({
      env: 'development',
      keyId: KEY_ID,
      kind: 'valid',
    });
  });

  it('is 401 IntegrityRefused for an assertion the API refuses (a replay, an unknown key)', async () => {
    useAttestApi(() =>
      Response.json(
        { message: 'AttestationRefused', status: 401 },
        { status: 401 },
      ),
    );
    const res = await refresh({
      assertion: ASSERTION,
      challenge: await challenge(),
      keyId: KEY_ID,
    });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'IntegrityRefused' });
  });
});
