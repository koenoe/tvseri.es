import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { USER_DISPLAY_COOKIE_NAME } from './cookies';
import { readCookieUser, readDisplayUsername } from './displayUsername';

const SEED = { seed: 20261130 };
const NAME = USER_DISPLAY_COOKIE_NAME;

// Other cookies around it, written the way Next writes values
const otherCookieArb = fc
  .tuple(fc.stringMatching(/^[a-z_]{1,12}$/), fc.string())
  .filter(([name]) => name !== NAME)
  .map(([name, value]) => `${name}=${encodeURIComponent(value)}`);

describe('readCookieUser: properties (auth-16)', () => {
  it('reads back any username Next wrote, wherever the cookie sits', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, unit: 'grapheme' }),
        fc.array(otherCookieArb, { maxLength: 3 }),
        fc.array(otherCookieArb, { maxLength: 3 }),
        (username, before, after) => {
          const cookie = [
            ...before,
            `${NAME}=${encodeURIComponent(username)}`,
            ...after,
          ].join('; ');

          expect(readCookieUser(cookie, NAME)).toBe(username);
          expect(readDisplayUsername(cookie)).toBe(username);
        },
      ),
      { ...SEED, numRuns: 300 },
    );
  });

  it('is null when the cookie is missing or empty, or only a name that starts or ends the same', () => {
    const lookalike = fc
      .tuple(
        fc.constantFrom('x', '_', 'a'),
        fc.constantFrom('prefix', 'suffix'),
      )
      .map(([extra, where]) =>
        where === 'prefix' ? `${extra}${NAME}` : `${NAME}${extra}`,
      );
    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(
            otherCookieArb,
            lookalike.map((name) => `${name}=juno`),
            fc.constant(`${NAME}=`),
          ),
          { maxLength: 4 },
        ),
        (cookies) => {
          // only an empty display cookie, if any
          const cookie = cookies.join('; ');
          expect(readCookieUser(cookie, NAME)).toBeNull();
        },
      ),
      { ...SEED, numRuns: 300 },
    );
  });

  it('is null for a value that is not URL encoding', () => {
    fc.assert(
      fc.property(
        fc.stringMatching(/^[a-z]{0,4}%(?:[g-z].?|[0-9a-f]?)$/),
        (value) => {
          expect(readCookieUser(`a=b; ${NAME}=${value}; c=d`, NAME)).toBeNull();
        },
      ),
      { ...SEED, numRuns: 100 },
    );
  });
});
