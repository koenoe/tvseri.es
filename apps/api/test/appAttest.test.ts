import { IOS_APP_ID } from '@tvseri.es/constants';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { db } from './db';
import { assertionFor, type DeviceKey, newDeviceKey } from './fakeAppAttest';
import { request } from './request';

/**
 * App Attest's records: a key once its attestation passed, its counter
 * moved on by every assertion, and each challenge spent once. Apple's own
 * checks of an attestation are verify.test.ts's, on real attestations; here
 * the device is a local P-256 key whose public key Apple's checks "return".
 */

const device = vi.hoisted(() => ({ publicKey: '' }));
vi.mock('@/lib/appAttest/verify', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/appAttest/verify')>();
  return {
    ...real,
    verifyAttestation: vi.fn(
      async ({ attestation }: Readonly<{ attestation: Uint8Array }>) => {
        if (Buffer.from(attestation).toString() !== 'genuine') {
          throw new real.AttestationRefused('nonce does not match');
        }
        return {
          env: 'production',
          publicKey: device.publicKey,
          receipt: new Uint8Array([1, 2, 3]),
        };
      },
    ),
  };
});

const KEY_ID = `${'k'.repeat(43)}=`;
const challenge = (n: number) => `head.claims${n}.signature`;

let key: DeviceKey;

beforeEach(() => {
  key = newDeviceKey();
  device.publicKey = key.publicKey;
});

const attest = (body: Partial<Record<string, string>> = {}) =>
  request('/app-attest/attestations', {
    body: {
      attestation: Buffer.from('genuine').toString('base64'),
      challenge: challenge(1),
      keyId: KEY_ID,
      ...body,
    },
    method: 'POST',
  });

const assert = (counter: number, challengeText: string, keyId = KEY_ID) =>
  request('/app-attest/assertions', {
    body: {
      assertion: Buffer.from(
        assertionFor(key, {
          appId: IOS_APP_ID,
          challenge: challengeText,
          counter,
        }),
      ).toString('base64'),
      challenge: challengeText,
      keyId,
    },
    method: 'POST',
  });

describe('POST /app-attest/attestations', () => {
  it('keeps an attested key with its public key, counter 0 and environment, and answers the environment', async () => {
    const res = await attest();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ env: 'production' });
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    const stored = db
      .dump('Connections')
      .find((item) => item.pk === `ATTEST#KEY#${KEY_ID}`);
    expect(stored).toMatchObject({
      counter: 0,
      env: 'production',
      publicKey: key.publicKey,
      sk: 'KEY',
    });
  });

  it('is 401 AttestationRefused for an attestation Apple’s checks refuse, keeping nothing', async () => {
    const res = await attest({
      attestation: Buffer.from('forged').toString('base64'),
    });
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ message: 'AttestationRefused' });
    expect(
      db
        .dump('Connections')
        .filter((item) => String(item.pk).startsWith('ATTEST#')),
    ).toEqual([]);
  });

  it('is 401 for a challenge already spent', async () => {
    expect((await attest()).status).toBe(200);
    const again = await attest({ keyId: `${'j'.repeat(43)}=` });
    expect(again.status).toBe(401);
  });

  it('is 400 for a body that isn’t an attestation', async () => {
    expect((await attest({ keyId: 'short' })).status).toBe(400);
    expect((await attest({ attestation: 'not base64!' })).status).toBe(400);
  });
});

describe('POST /app-attest/assertions', () => {
  it('takes an assertion by the attested key and moves its counter on', async () => {
    await attest();
    const res = await assert(1, challenge(2));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ env: 'production' });
    expect((await assert(5, challenge(3))).status).toBe(200);
    const stored = db
      .dump('Connections')
      .find((item) => item.pk === `ATTEST#KEY#${KEY_ID}`);
    expect(stored?.counter).toBe(5);
  });

  it('refuses a replayed assertion: the counter never moves back or stays', async () => {
    await attest();
    expect((await assert(3, challenge(2))).status).toBe(200);
    expect((await assert(3, challenge(4))).status).toBe(401);
    expect((await assert(2, challenge(5))).status).toBe(401);
  });

  it('refuses a challenge already spent, even with a fresh counter', async () => {
    await attest();
    expect((await assert(1, challenge(2))).status).toBe(200);
    expect((await assert(2, challenge(2))).status).toBe(401);
  });

  it('is 401 for a key it never attested', async () => {
    const res = await assert(1, challenge(2), `${'u'.repeat(43)}=`);
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ message: 'AttestationRefused' });
  });

  it('refuses an assertion signed by another key', async () => {
    await attest();
    key = newDeviceKey();
    expect((await assert(1, challenge(2))).status).toBe(401);
  });
});
