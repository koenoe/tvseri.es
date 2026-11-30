import fc from 'fast-check';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { ConnectionLinkRequestSchema } from './connections';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

/** RFC 6265, character by character: a name is an HTTP token */
const TOKEN = new Set(
  "!#$%&'*+-.^_`|~0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ",
);
/** cookie-octet: printable ASCII but for space, `"`, `,`, `;` and `\\` */
const isOctet = (char: string) => {
  const code = char.charCodeAt(0);
  return (
    char.length === 1 &&
    code >= 0x21 &&
    code <= 0x7e &&
    !['"', ',', ';', '\\'].includes(char)
  );
};
const fits = (cookie: Readonly<{ name: string; value: string }>) => {
  const { name, value } = cookie;
  const bare =
    value.length >= 2 && value.startsWith('"') && value.endsWith('"')
      ? value.slice(1, -1)
      : value;
  return (
    name.length > 0 &&
    [...name].every((char) => TOKEN.has(char)) &&
    [...bare].every(isOctet)
  );
};

/**
 * A string of allowed characters with at most one refused one put in, so a
 * cookie one character out of line is common
 */
const nearArb = (
  allowed: string,
  refused: ReadonlyArray<string>,
  minLength: number,
) =>
  fc
    .tuple(
      fc.string({
        maxLength: 6,
        minLength,
        unit: fc.constantFrom(...allowed),
      }),
      fc.option(fc.constantFrom(...refused), { freq: 2 }),
      fc.nat(),
    )
    .map(([text, odd, at]) => {
      if (odd === null) {
        return text;
      }
      const cut = at % (text.length + 1);
      return `${text.slice(0, cut)}${odd}${text.slice(cut)}`;
    });
const REFUSED_VALUE = ['"', ';', ',', ' ', '\\', '\r', '\n', '\0', '\x7f', 'é'];

/** Any cookie a browser extension might hand over, header-breaking ones too */
const cookieArb = fc.record({
  domain: fc.constant('.service.example'),
  expiresDate: fc.constant(null),
  httpOnly: fc.boolean(),
  name: fc.oneof(
    fc.string({ maxLength: 10, minLength: 1, unit: 'binary' }),
    nearArb('aZ09-_.!#~`|', [' ', '=', ';', ',', 'é', '\t', '"', '('], 1),
    fc.constantFrom('NetflixId', 'session-id', 'a b', 'x;y', 'é'),
  ),
  path: fc.constant('/'),
  sameSite: fc.constant(null),
  secure: fc.boolean(),
  value: fc.oneof(
    fc.string({ maxLength: 16, unit: 'binary' }),
    nearArb('aZ09=-_/:.!', REFUSED_VALUE, 0),
    nearArb('aZ09=-_/:.!', REFUSED_VALUE, 0).map((inner) => `"${inner}"`),
    fc.constantFrom('v=1', '"quoted"', 'a;b', 'line\r\nx-injected: 1', '\0'),
  ),
});

/** A user agent: printable ASCII, or anything else a string may hold */
const agentArb = fc.oneof(
  fc.string({ maxLength: 20, unit: 'binary' }),
  fc.string({ maxLength: 20, unit: 'grapheme-ascii' }),
  fc.string({
    maxLength: 12,
    unit: fc.constantFrom(...'Mozilla/5.0 ', '\t', '\r', '\n', '\x7f', 'é'),
  }),
);

describe('what a link stores (property)', () => {
  it('keeps exactly the cookies a request header carries as they are, and only such a user agent', () => {
    fc.assert(
      fc.property(
        fc.array(cookieArb, { maxLength: 4 }),
        fc.option(agentArb, { nil: undefined }),
        (cookies, userAgent) => {
          const parsed = v.safeParse(ConnectionLinkRequestSchema, {
            code: '1234',
            cookies,
            ...(userAgent !== undefined && { userAgent }),
          });
          const agentFits =
            userAgent === undefined || /^[\x20-\x7E]+$/.test(userAgent);
          // An odd cookie is left out, never the reason a link fails
          expect(parsed.success).toBe(agentFits);
          if (!parsed.success) {
            return;
          }
          const { cookies: kept, userAgent: agent } = parsed.output;
          expect(kept).toEqual(cookies.filter(fits));
          const header = kept
            .map((cookie) => `${cookie.name}=${cookie.value}`)
            .join('; ');
          const headers = new Headers();
          // Throws on a value a header can't carry
          headers.set('cookie', header);
          // Nothing splits into another cookie or another header
          expect(headers.get('cookie')).toBe(header);
          if (agent !== undefined) {
            headers.set('user-agent', agent);
            // As sent, but for the spaces around it a header drops
            expect(headers.get('user-agent')).toBe(agent.trim());
          }
        },
      ),
    );
  });
});
