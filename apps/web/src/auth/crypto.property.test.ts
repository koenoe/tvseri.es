import fc from 'fast-check';
import { base64url, CompactEncrypt } from 'jose';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { decryptToken, encryptToken, type TokenPayload } from './crypto';

const SEED = 20261130;
const SECRET = 'test-secret';

/** The cookie key for `secret`, derived the way `crypto.ts` does */
async function keyFor(secret: string): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const material = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      hash: 'SHA-256',
      iterations: 100000,
      name: 'PBKDF2',
      salt: encoder.encode('tvseries-session'),
    },
    material,
    256,
  );
  return new Uint8Array(bits);
}

// Any string, lone surrogates included; any finite number
const payloadArb: fc.Arbitrary<TokenPayload> = fc.record({
  accessToken: fc.string({ unit: 'binary' }),
  expiresAt: fc.oneof(
    fc.integer({ max: 4_000_000_000, min: 0 }),
    fc.double({ noDefaultInfinity: true, noNaN: true }),
  ),
  refreshToken: fc.string({ unit: 'binary' }),
});

describe('session cookie crypto: properties', () => {
  beforeEach(() => {
    vi.stubEnv('SECRET_KEY', SECRET);
  });

  it('round-trips every token payload (auth-1)', async () => {
    await fc.assert(
      fc.asyncProperty(payloadArb, async (payload) => {
        const decrypted = await decryptToken(await encryptToken(payload));
        // JSON has one zero: -0 comes back as 0, which no reader can tell apart
        expect(decrypted).toEqual({
          ...payload,
          expiresAt: payload.expiresAt === 0 ? 0 : payload.expiresAt,
        });
      }),
      { numRuns: 150, seed: SEED },
    );
  });

  it('returns null, never throws, for any string that is not one of its cookies (auth-2)', async () => {
    const segment = fc.base64String().map((s) => s.replace(/=+$/, ''));
    const lookalike = fc
      .array(segment, { maxLength: 6, minLength: 1 })
      .map((parts) => parts.join('.'));

    await fc.assert(
      fc.asyncProperty(fc.oneof(fc.string(), lookalike), async (cookie) => {
        await expect(decryptToken(cookie)).resolves.toBeNull();
      }),
      { numRuns: 200, seed: SEED },
    );
  });

  it('returns null for one of its cookies with any byte changed (auth-2)', async () => {
    const cookie = await encryptToken({
      accessToken: 'access-1',
      expiresAt: 1_800_000_000,
      refreshToken: 'refresh-1',
    });
    const segments = cookie.split('.');
    // header, encrypted key (empty for `dir`), iv, ciphertext, tag
    expect(segments).toHaveLength(5);

    const tamperArb = fc.record({
      at: fc.nat(),
      flip: fc.integer({ max: 255, min: 1 }),
      segment: fc.integer({ max: 4, min: 0 }),
    });

    await fc.assert(
      fc.asyncProperty(tamperArb, async ({ at, flip, segment }) => {
        const bytes = base64url.decode(segments[segment] ?? '');
        // The empty key segment can't flip a byte: give it one instead
        const changed =
          bytes.length === 0
            ? Uint8Array.of(flip)
            : bytes.map((byte, i) =>
                i === at % bytes.length ? byte ^ flip : byte,
              );
        const tampered = segments
          .map((part, i) => (i === segment ? base64url.encode(changed) : part))
          .join('.');
        expect(tampered).not.toBe(cookie);

        await expect(decryptToken(tampered)).resolves.toBeNull();
      }),
      { numRuns: 200, seed: SEED },
    );
  });

  describe('cookies the key did not write', () => {
    // PBKDF2 runs on every secret switch: the other secret's cookies are
    // made once, up front
    const payloads = fc.sample(payloadArb, { numRuns: 10, seed: SEED });
    let otherSecret: string[] = [];
    let key: Uint8Array = new Uint8Array();

    beforeAll(async () => {
      vi.stubEnv('SECRET_KEY', 'another-secret');
      otherSecret = await Promise.all(payloads.map((p) => encryptToken(p)));
      vi.stubEnv('SECRET_KEY', SECRET);
      key = await keyFor(SECRET);
    });

    it('returns null for a cookie made with another secret (auth-2, auth-3)', async () => {
      for (const cookie of otherSecret) {
        await expect(decryptToken(cookie)).resolves.toBeNull();
      }
      // and the key for this secret still reads its own cookies
      const [first] = payloads;
      if (first) {
        await expect(
          decryptToken(await encryptToken(first)),
        ).resolves.not.toBeNull();
      }
    });

    it('returns null for a cookie that names another alg or enc, made with this key (auth-2)', async () => {
      const headerArb = fc.oneof(
        fc.record({
          alg: fc.constantFrom('A256KW', 'A256GCMKW'),
          enc: fc.constantFrom(
            'A128GCM',
            'A192GCM',
            'A256GCM',
            'A128CBC-HS256',
            'A256CBC-HS512',
          ),
        }),
        // `dir` with another enc: that enc's key length from the same key
        fc.constantFrom(
          { alg: 'dir', enc: 'A128GCM' },
          { alg: 'dir', enc: 'A192GCM' },
          { alg: 'dir', enc: 'A128CBC-HS256' },
        ),
      );
      const keyLength: Record<string, number> = {
        'A128CBC-HS256': 32,
        A128GCM: 16,
        A192GCM: 24,
      };

      await fc.assert(
        fc.asyncProperty(headerArb, payloadArb, async (header, payload) => {
          const encryptionKey =
            header.alg === 'dir' ? key.slice(0, keyLength[header.enc]) : key;
          const cookie = await new CompactEncrypt(
            new TextEncoder().encode(JSON.stringify(payload)),
          )
            .setProtectedHeader(header)
            .encrypt(encryptionKey);

          await expect(decryptToken(cookie)).resolves.toBeNull();
        }),
        { numRuns: 60, seed: SEED },
      );
    });

    it('returns null for its own kind of cookie that does not hold a token payload (auth-2)', async () => {
      const isPayload = (value: unknown) =>
        typeof value === 'object' &&
        value !== null &&
        typeof Reflect.get(value, 'accessToken') === 'string' &&
        typeof Reflect.get(value, 'expiresAt') === 'number' &&
        typeof Reflect.get(value, 'refreshToken') === 'string';
      // A payload with one field missing or of the wrong type, or any JSON
      const plaintextArb = fc
        .oneof(
          fc
            .tuple(
              payloadArb,
              fc.constantFrom('accessToken', 'expiresAt', 'refreshToken'),
              fc.oneof(fc.constant(undefined), fc.jsonValue()),
            )
            .map(([payload, field, value]) => ({ ...payload, [field]: value })),
          fc.jsonValue(),
        )
        .filter((value) => !isPayload(value));

      await fc.assert(
        fc.asyncProperty(plaintextArb, async (plaintext) => {
          const cookie = await new CompactEncrypt(
            new TextEncoder().encode(JSON.stringify(plaintext)),
          )
            .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
            .encrypt(key);

          await expect(decryptToken(cookie)).resolves.toBeNull();
        }),
        { numRuns: 100, seed: SEED },
      );
    });
  });

  it('throws without SECRET_KEY instead of reading the cookie as invalid (auth-3)', async () => {
    const cookie = await encryptToken({
      accessToken: 'a',
      expiresAt: 1,
      refreshToken: 'r',
    });

    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(undefined, ''),
        payloadArb,
        async (missing, payload) => {
          vi.stubEnv('SECRET_KEY', missing);
          await expect(encryptToken(payload)).rejects.toThrow('SECRET_KEY');
          await expect(decryptToken(cookie)).rejects.toThrow('SECRET_KEY');
        },
      ),
      { numRuns: 20, seed: SEED },
    );
  });
});
