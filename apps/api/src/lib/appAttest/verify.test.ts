import { decode, encode } from 'cbor2';
import { describe, expect, it } from 'vitest';
import { assertionFor, newDeviceKey } from '../../../test/fakeAppAttest';
import {
  DEVELOPMENT_KEY,
  FORGED_INTERMEDIATE,
  PRODUCTION_KEY,
} from '../../../test/fixtures/appAttest';
import {
  AttestationRefused,
  verifyAssertion,
  verifyAttestation,
} from './verify';

const bytes = (base64: string) => Buffer.from(base64, 'base64');

const attest = (
  vector: typeof PRODUCTION_KEY,
  overrides: Partial<{
    appId: string;
    attestation: Uint8Array;
    challenge: string;
    keyId: string;
    now: Date;
  }> = {},
) =>
  verifyAttestation({
    appId: vector.appId,
    attestation: bytes(vector.attestation),
    challenge: vector.challenge,
    keyId: vector.keyId,
    now: vector.validAt,
    ...overrides,
  });

/** The attestation with its certificate chain swapped for `x5c` */
const withChain = (
  vector: typeof PRODUCTION_KEY,
  x5c: ReadonlyArray<Uint8Array>,
) => {
  const decoded = decode(bytes(vector.attestation)) as {
    attStmt: { receipt: Uint8Array; x5c: Uint8Array[] };
    authData: Uint8Array;
    fmt: string;
  };
  return encode({
    attStmt: { receipt: decoded.attStmt.receipt, x5c: [...x5c] },
    authData: decoded.authData,
    fmt: decoded.fmt,
  });
};

const chainOf = (vector: typeof PRODUCTION_KEY) =>
  (decode(bytes(vector.attestation)) as { attStmt: { x5c: Uint8Array[] } })
    .attStmt.x5c;

describe('verifyAttestation', () => {
  it('accepts a production key, keeping its public key and receipt', async () => {
    const result = await attest(PRODUCTION_KEY);
    expect(result.env).toBe('production');
    expect(result.publicKey).toMatch(/^-----BEGIN PUBLIC KEY-----/);
    expect(result.receipt.length).toBeGreaterThan(1000);
  });

  it('accepts a development key (appattestdevelop) and says so', async () => {
    expect((await attest(DEVELOPMENT_KEY)).env).toBe('development');
  });

  it('refuses another app’s attestation (the RP ID is not our App ID)', async () => {
    await expect(
      attest(PRODUCTION_KEY, { appId: 'DKH28E327P.es.tvseri.app' }),
    ).rejects.toThrow(AttestationRefused);
  });

  it('refuses it for another challenge (the nonce doesn’t match)', async () => {
    await expect(
      attest(PRODUCTION_KEY, { challenge: 'another_challenge' }),
    ).rejects.toThrow(AttestationRefused);
  });

  it('refuses it for another key id', async () => {
    await expect(
      attest(PRODUCTION_KEY, { keyId: DEVELOPMENT_KEY.keyId }),
    ).rejects.toThrow(AttestationRefused);
  });

  it('refuses a chain that doesn’t lead to Apple’s App Attestation root', async () => {
    const [leaf] = chainOf(PRODUCTION_KEY);
    const [otherLeaf] = chainOf(DEVELOPMENT_KEY);
    if (!leaf || !otherLeaf) {
      throw new Error('fixture without a leaf');
    }
    for (const x5c of [
      // A self-signed intermediate that only takes Apple's name
      [leaf, FORGED_INTERMEDIATE],
      // No intermediate at all
      [leaf, otherLeaf],
    ]) {
      await expect(
        attest(PRODUCTION_KEY, { attestation: withChain(PRODUCTION_KEY, x5c) }),
      ).rejects.toThrow(AttestationRefused);
    }
  });

  it('refuses a leaf certificate outside its life', async () => {
    await expect(
      attest(PRODUCTION_KEY, { now: new Date('2024-12-22T00:00:00Z') }),
    ).rejects.toThrow(AttestationRefused);
    await expect(
      attest(PRODUCTION_KEY, { now: new Date('2024-02-06T00:00:00Z') }),
    ).rejects.toThrow(AttestationRefused);
  });

  it('refuses bytes that aren’t an attestation', async () => {
    await expect(
      attest(PRODUCTION_KEY, { attestation: Buffer.from('not cbor') }),
    ).rejects.toThrow(AttestationRefused);
  });
});

describe('verifyAssertion', () => {
  const APP_ID = 'DKH28E327P.es.tvseri.app';

  it('accepts an assertion over the challenge, signed by the key, and returns its counter', async () => {
    const key = newDeviceKey();
    const assertion = assertionFor(key, {
      appId: APP_ID,
      challenge: 'c1',
      counter: 1,
    });
    expect(
      await verifyAssertion({
        appId: APP_ID,
        assertion,
        challenge: 'c1',
        counter: 0,
        publicKey: key.publicKey,
      }),
    ).toEqual({ counter: 1 });
  });

  it('refuses a counter that doesn’t move on (a replayed assertion)', async () => {
    const key = newDeviceKey();
    const assertion = assertionFor(key, {
      appId: APP_ID,
      challenge: 'c1',
      counter: 4,
    });
    for (const counter of [4, 5]) {
      await expect(
        verifyAssertion({
          appId: APP_ID,
          assertion,
          challenge: 'c1',
          counter,
          publicKey: key.publicKey,
        }),
      ).rejects.toThrow(AttestationRefused);
    }
  });

  it('refuses an assertion over another challenge, by another key or for another app', async () => {
    const key = newDeviceKey();
    const stranger = newDeviceKey();
    const assertion = assertionFor(key, {
      appId: APP_ID,
      challenge: 'c1',
      counter: 1,
    });
    const cases = [
      { appId: APP_ID, challenge: 'c2', publicKey: key.publicKey },
      { appId: APP_ID, challenge: 'c1', publicKey: stranger.publicKey },
      {
        appId: 'DKH28E327P.es.tvseri.other',
        challenge: 'c1',
        publicKey: key.publicKey,
      },
    ];
    for (const { appId, challenge, publicKey } of cases) {
      await expect(
        verifyAssertion({ appId, assertion, challenge, counter: 0, publicKey }),
      ).rejects.toThrow(AttestationRefused);
    }
  });
});
