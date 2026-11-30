import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createAuthServerFetch } from './authServerFetch';

const SEED = { seed: 20261130 };

/** What the auth server (or a CDN or firewall in front of it) answers */
const answerArb = fc.record({
  body: fc.oneof(
    fc.constant(JSON.stringify({ error: 'invalid_grant' })),
    fc
      .constantFrom(
        'invalid_request',
        'invalid_client',
        'unauthorized_client',
        'unsupported_grant_type',
        'invalid_grant ',
        'INVALID_GRANT',
      )
      .map((error) => JSON.stringify({ error })),
    fc.jsonValue().map((value) => JSON.stringify(value)),
    fc.constantFrom('<html>Forbidden</html>', '', 'invalid_grant'),
  ),
  status: fc.oneof(
    fc.constantFrom(200, 204, 301, 302, 400, 401, 403, 404, 429, 500, 502, 503),
    fc.integer({ max: 599, min: 200 }),
  ),
});

const pathArb = fc.oneof(
  fc.constantFrom(
    '/token',
    '/auth/token',
    '/userinfo',
    '/.well-known/jwks.json',
    '/tokens',
  ),
  fc.webPath(),
);

const isInvalidGrant = (body: string) => {
  try {
    const parsed: unknown = JSON.parse(body);
    return (
      typeof parsed === 'object' &&
      parsed !== null &&
      !Array.isArray(parsed) &&
      (parsed as { error?: unknown }).error === 'invalid_grant'
    );
  } catch {
    return false;
  }
};

describe('createAuthServerFetch: properties (auth-5)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('passes on only answers that are a verdict; everything else throws, so the session is kept', async () => {
    await fc.assert(
      fc.asyncProperty(answerArb, pathArb, async ({ body, status }, path) => {
        const noBody = [204, 205, 304].includes(status);
        vi.stubGlobal(
          'fetch',
          vi.fn(async () => new Response(noBody ? null : body, { status })),
        );
        const authFetch = createAuthServerFetch(1000);
        const url = `https://auth.tvseri.es${path}`;

        const outage = status >= 500 || status === 429;
        const refusedOther =
          status >= 400 &&
          status < 500 &&
          path.endsWith('/token') &&
          !(!noBody && isInvalidGrant(body));
        const call = authFetch(url, { method: 'POST' });
        // every call gives up on its own (auth-35)
        expect(vi.mocked(fetch).mock.lastCall?.[1]?.signal).toBeInstanceOf(
          AbortSignal,
        );

        if (outage || refusedOther) {
          await expect(call).rejects.toThrow(
            `Auth server responded with ${status}`,
          );
        } else {
          const response = await call;
          expect(response.status).toBe(status);
          // the body is still there for OpenAuth to read
          if (!noBody) {
            await expect(response.text()).resolves.toBe(body);
          }
        }
      }),
      { ...SEED, numRuns: 400 },
    );
  });

  it('decides on the URL the same for a string, a URL and a Request', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('string', 'url', 'request'),
        async (kind) => {
          vi.stubGlobal(
            'fetch',
            vi.fn(async () =>
              Response.json({ error: 'invalid_client' }, { status: 401 }),
            ),
          );
          const url = 'https://auth.tvseri.es/token';
          const input =
            kind === 'string'
              ? url
              : kind === 'url'
                ? new URL(url)
                : new Request(url);
          await expect(createAuthServerFetch(1000)(input)).rejects.toThrow();
        },
      ),
      { ...SEED, numRuns: 6 },
    );
  });
});
