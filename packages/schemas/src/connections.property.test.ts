import fc from 'fast-check';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { ConnectionLinkRequestSchema } from './connections';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

/** Any cookie a browser extension might hand over, header-breaking ones too */
const cookieArb = fc.record({
  domain: fc.constant('.service.example'),
  expiresDate: fc.constant(null),
  httpOnly: fc.boolean(),
  name: fc.oneof(
    fc.string({ maxLength: 10, minLength: 1, unit: 'binary' }),
    fc.constantFrom('NetflixId', 'session-id', 'a b', 'x;y', 'é'),
  ),
  path: fc.constant('/'),
  sameSite: fc.constant(null),
  secure: fc.boolean(),
  value: fc.oneof(
    fc.string({ maxLength: 16, unit: 'binary' }),
    fc.constantFrom('v=1', '"quoted"', 'a;b', 'line\r\nx-injected: 1', '\0'),
  ),
});

describe('what a link stores (property)', () => {
  it('only cookies and a user agent a request header carries as they are', () => {
    fc.assert(
      fc.property(
        fc.array(cookieArb, { maxLength: 4 }),
        fc.option(
          fc.oneof(
            fc.string({ maxLength: 20, unit: 'binary' }),
            fc.string({ maxLength: 20, unit: 'grapheme-ascii' }),
          ),
          { nil: undefined },
        ),
        (cookies, userAgent) => {
          const parsed = v.safeParse(ConnectionLinkRequestSchema, {
            code: '1234',
            cookies,
            ...(userAgent !== undefined && { userAgent }),
          });
          if (!parsed.success) {
            return;
          }
          const { cookies: kept, userAgent: agent } = parsed.output;
          const header = kept
            .map((cookie) => `${cookie.name}=${cookie.value}`)
            .join('; ');
          const headers = new Headers();
          // Throws on a value a header can't carry
          headers.set('cookie', header);
          // Nothing splits into another cookie or another header
          expect(headers.get('cookie')).toBe(header);
          for (const cookie of kept) {
            expect(cookie.value).not.toMatch(/[;,\s\\]/);
            expect(cookie.name).not.toMatch(/[=;,\s]/);
          }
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
