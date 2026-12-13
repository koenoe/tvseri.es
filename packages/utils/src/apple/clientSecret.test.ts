import { generateKeyPairSync, verify } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';

import { appleKeyFrom, createAppleClientSecrets } from './clientSecret';

const { privateKey, publicKey } = generateKeyPairSync('ec', {
  namedCurve: 'P-256',
});
const KEY = {
  keyId: 'KEY1234567',
  privateKey: privateKey.export({ format: 'pem', type: 'pkcs8' }).toString(),
  teamId: 'DKH28E327P',
};

const decode = (part: string) =>
  JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));

const clock = (start: number) => {
  let now = start;
  return {
    advance: (seconds: number) => {
      now += seconds * 1000;
    },
    now: () => now,
  };
};

const T0 = Date.UTC(2026, 11, 13, 12);
const HOUR = 3600;

describe('createAppleClientSecrets', () => {
  it('signs the JWT Apple asks for: ES256 with the key id, from the team, about the client, for Apple', () => {
    const { now } = clock(T0);
    const secret = createAppleClientSecrets(KEY, now)('es.tvseri.web');
    const [header, payload, signature] = secret.split('.');

    expect(decode(header ?? '')).toEqual({ alg: 'ES256', kid: 'KEY1234567' });
    expect(decode(payload ?? '')).toEqual({
      aud: 'https://appleid.apple.com',
      exp: T0 / 1000 + 24 * HOUR,
      iat: T0 / 1000,
      iss: 'DKH28E327P',
      sub: 'es.tvseri.web',
    });
    expect(
      verify(
        'sha256',
        Buffer.from(`${header}.${payload}`),
        { dsaEncoding: 'ieee-p1363', key: publicKey },
        Buffer.from(signature ?? '', 'base64url'),
      ),
    ).toBe(true);
  });

  it('keeps one secret per client while it has more than an hour left, then mints a new one', () => {
    const time = clock(T0);
    const secrets = createAppleClientSecrets(KEY, time.now);
    const first = secrets('es.tvseri.app');

    time.advance(22 * HOUR);
    expect(secrets('es.tvseri.app')).toBe(first);
    expect(secrets('es.tvseri.web')).not.toBe(first);

    time.advance(HOUR + 1);
    const next = secrets('es.tvseri.app');
    expect(next).not.toBe(first);
    expect(decode(next.split('.')[1] ?? '').exp).toBe(
      (T0 + (47 * HOUR + 1) * 1000) / 1000,
    );
  });

  it('never asks Apple for more than its six-month ceiling', () => {
    const { now } = clock(T0);
    const payload = decode(
      createAppleClientSecrets(KEY, now)('es.tvseri.app').split('.')[1] ?? '',
    );
    expect(payload.exp - payload.iat).toBeLessThanOrEqual(15_777_000);
  });
});

describe('appleKeyFrom', () => {
  // As the setup doc makes it: `base64 -i AuthKey.p8 | tr -d '\n'`
  const BASE64 = Buffer.from(KEY.privateKey).toString('base64');

  it('decodes the one-line base64 .p8 back to the PEM, newlines and all, for our team', () => {
    const key = appleKeyFrom({ keyId: KEY.keyId, privateKeyBase64: BASE64 });

    expect(key).toEqual(KEY);
    expect(key?.privateKey).toContain('\n');
    expect(createAppleClientSecrets(key ?? KEY)('es.tvseri.web')).toMatch(
      /^[\w-]+\.[\w-]+\.[\w-]+$/,
    );
  });

  it.each([
    ['the placeholder', { keyId: 'unset', privateKeyBase64: BASE64 }],
    ['an empty id', { keyId: '', privateKeyBase64: BASE64 }],
    ['no key', { keyId: KEY.keyId }],
  ])('is nothing with %s, so Apple stays off', (_, values) => {
    expect(appleKeyFrom(values)).toBeUndefined();
  });

  it.each([
    ['not base64 of a key', 'bm90IGEga2V5'],
    ['the PEM pasted as it is', KEY.privateKey],
    ['garbage', '%%%'],
  ])(
    'keeps Apple off and logs, without throwing, for %s',
    (_, privateKeyBase64) => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});

      expect(
        appleKeyFrom({ keyId: KEY.keyId, privateKeyBase64 }),
      ).toBeUndefined();
      expect(error).toHaveBeenCalledWith(
        'APPLE KEY UNREADABLE',
        expect.anything(),
      );
      error.mockRestore();
    },
  );
});
