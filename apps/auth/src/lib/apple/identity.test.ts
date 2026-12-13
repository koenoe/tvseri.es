import { describe, expect, it } from 'vitest';

import { hashNonce, readAppleIdentity } from './identity';

describe('hashNonce', () => {
  // The same vector is asserted by the iOS app's AppleNonce tests, so the
  // app and the server provably hash the nonce alike
  it('is the lowercase hex SHA-256 the app sends Apple', () => {
    expect(hashNonce('tvseri.es nonce vector')).toBe(
      '2f9392321c3b6d031fec576c212fec6f9bb93b6bbfb30b8647ccb7294906e7e3',
    );
  });
});

describe('readAppleIdentity', () => {
  const ISS = 'https://appleid.apple.com';

  it.each([
    ['a boolean', true],
    ['the string Apple has sent', 'true'],
  ])(
    'counts the address as verified when email_verified is %s',
    (_, verified) => {
      expect(
        readAppleIdentity({
          email: 'a@example.com',
          email_verified: verified,
          iss: ISS,
          sub: 's',
        }),
      ).toEqual({ email: 'a@example.com', emailVerified: true, sub: 's' });
    },
  );

  it('never counts an address Apple doesn’t call verified', () => {
    expect(
      readAppleIdentity({
        email: 'a@example.com',
        email_verified: 'false',
        iss: ISS,
        sub: 's',
      }).emailVerified,
    ).toBe(false);
  });

  it('refuses a token from another issuer', () => {
    expect(() =>
      readAppleIdentity({ iss: 'https://evil.example', sub: 's' }),
    ).toThrow('Not an Apple identity token');
  });
});
