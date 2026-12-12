import { describe, expect, it, vi } from 'vitest';

import { checkAppToken } from '../../_lib/integrity';
import {
  attestPost,
  ENFORCING,
  useAttestApi,
} from '../../_lib/testing/attestCall';
import { expectContract } from '../../_lib/testing/contract';

vi.mock('../../_lib/appConfig', () => ({
  readAppConfig: async () => ENFORCING,
}));

const { POST: challengeRoute } = await import('../challenge/route');
const { POST } = await import('./route');

const KEY_ID = `${'k'.repeat(43)}=`;
const ATTESTATION = Buffer.from('attestation-bytes').toString('base64');

const challenge = async () =>
  (
    (await (
      await challengeRoute(attestPost('/attest/challenge', {}), undefined)
    ).json()) as { challenge: string }
  ).challenge;

const verify = (body: unknown) =>
  POST(attestPost('/attest/verify', body), undefined);

describe('POST /api/app/attest/verify', () => {
  it('hands a genuine install’s attestation to the API and answers an app token for its key, an hour long', async () => {
    const calls = useAttestApi();
    const body = {
      attestation: ATTESTATION,
      challenge: await challenge(),
      keyId: KEY_ID,
    };
    const res = await verify(body);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    const answer = (await res.json()) as { expiresIn: number; token: string };
    expect(answer.expiresIn).toBe(3600);
    expect(calls).toEqual([{ body, path: '/app-attest/attestations' }]);
    const headers = new Headers({ 'x-app-token': answer.token });
    expect(await checkAppToken(headers)).toEqual({
      env: 'production',
      keyId: KEY_ID,
      kind: 'valid',
    });
    await expectContract('attest-token', 'token', {
      expiresIn: 3600,
      token: 'header.claims.signature',
    });
  });

  it('is 401 IntegrityRefused when the API refuses the attestation, so the app makes a new key', async () => {
    useAttestApi(() =>
      Response.json(
        { message: 'AttestationRefused', status: 401 },
        { status: 401 },
      ),
    );
    const res = await verify({
      attestation: ATTESTATION,
      challenge: await challenge(),
      keyId: KEY_ID,
    });
    expect(res.status).toBe(401);
    expect(res.headers.get('www-authenticate')).toBe(
      'AppToken realm="tvseri.es"',
    );
    await expectContract('error', 'integrity-refused', await res.json());
  });

  it('refuses a challenge this server didn’t make, or one past its 10 minutes, without asking the API', async () => {
    const calls = useAttestApi();
    const forged =
      'eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiJhcHAtYXR0ZXN0LWNoYWxsZW5nZSJ9.c2lnbmF0dXJl';
    const old = await challenge();
    vi.useFakeTimers({ now: Date.now() + 11 * 60_000, toFake: ['Date'] });
    try {
      for (const stale of [forged, old]) {
        const res = await verify({
          attestation: ATTESTATION,
          challenge: stale,
          keyId: KEY_ID,
        });
        expect(res.status).toBe(401);
      }
    } finally {
      vi.useRealTimers();
    }
    expect(calls).toEqual([]);
  });

  it('is 400 for a body that isn’t an attestation, without asking the API', async () => {
    const calls = useAttestApi();
    for (const body of [
      null,
      {
        attestation: ATTESTATION,
        challenge: await challenge(),
        keyId: 'short',
      },
      {
        attestation: 'not base64!',
        challenge: await challenge(),
        keyId: KEY_ID,
      },
    ]) {
      expect((await verify(body)).status).toBe(400);
    }
    expect(calls).toEqual([]);
  });

  it('is 502 Failed when the API can’t answer: the app keeps its key and tries later', async () => {
    useAttestApi(() => new Response('down', { status: 503 }));
    const res = await verify({
      attestation: ATTESTATION,
      challenge: await challenge(),
      keyId: KEY_ID,
    });
    expect(res.status).toBe(502);
  });
});
