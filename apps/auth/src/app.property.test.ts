import { AUTH_EDGE_KEY_HEADER as EDGE_KEY_HEADER } from '@tvseri.es/constants';
import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { browser, ORIGIN } from './testing/browser';
import { authorizeUrl, createTestApp, TEST_EDGE_KEY } from './testing/testApp';

const SEED = { seed: 20261130 };

/** Forwarded headers anyone can send to the function URL */
const forgedArb = fc.record(
  {
    'x-forwarded-host': fc.domain(),
    'x-forwarded-port': fc.integer({ max: 65535, min: 1 }).map(String),
    'x-forwarded-proto': fc.constantFrom('http', 'https', 'ftp'),
  },
  { requiredKeys: [] },
);

describe('issuer origin: properties (auth-27)', () => {
  it('names itself from its configured origin, whatever forwarded headers say', async () => {
    const test = createTestApp();
    await fc.assert(
      fc.asyncProperty(forgedArb, async (headers) => {
        const res = await test.app.request(
          `${ORIGIN}/.well-known/oauth-authorization-server`,
          { headers },
        );
        const body = (await res.json()) as Record<string, unknown>;

        expect(body.issuer).toBe(ORIGIN);
        for (const key of [
          'authorization_endpoint',
          'jwks_uri',
          'token_endpoint',
        ]) {
          expect(String(body[key]).startsWith(`${ORIGIN}/`)).toBe(true);
        }
      }),
      { ...SEED, numRuns: 50 },
    );
  });
});

/** A code request from its own browser, through the edge from one address */
async function requestCode(
  test: ReturnType<typeof createTestApp>,
  fields: Readonly<{ email: string; verify_email: string }>,
) {
  const b = browser(test.app);
  await b.get(authorizeUrl(ORIGIN));
  const res = await b.post(
    '/code/authorize',
    { action: 'request', ...fields },
    {
      'cloudfront-viewer-address': '198.51.100.10:46532',
      [EDGE_KEY_HEADER]: TEST_EDGE_KEY,
    },
  );
  return res.text();
}

describe('code send caps: properties (auth-31, auth-33)', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const DAY = 24 * 60 * 60 * 1000;

  // Posts that send nothing: a filled honeypot, or not an address
  const junkArb = fc.oneof(
    fc.emailAddress().map((email) => ({ email, verify_email: email })),
    fc
      .oneof(
        fc.constantFrom('not-an-address', 'ana@example', '@example.com', ''),
        fc.string().filter((s) => !s.includes('@')),
      )
      .map((email) => ({ email, verify_email: '' })),
  );

  it('posts that send nothing never take a slot of the network’s hourly cap', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(junkArb, { maxLength: 11, minLength: 10 }),
        async (junk) => {
          vi.useFakeTimers({
            now: Math.floor(Date.now() / DAY) * DAY + DAY / 2,
            toFake: ['Date'],
          });
          const test = createTestApp();
          for (const fields of junk) {
            await requestCode(test, fields);
          }
          expect(test.mail).toHaveLength(0);
          // All 10 of the hour's slots are still free, and the cap still holds
          for (let i = 0; i < 10; i++) {
            const html = await requestCode(test, {
              email: `ana${i}@example.com`,
              verify_email: '',
            });
            expect(html).toContain('Check your email');
          }
          expect(test.mail).toHaveLength(10);
          const refused = await requestCode(test, {
            email: 'one-more@example.com',
            verify_email: '',
          });
          expect(refused).toContain('Email codes are paused for now.');
          expect(test.mail).toHaveLength(10);
        },
      ),
      { ...SEED, numRuns: 4 },
    );
  });

  it('a failed code email never puts the address in the log', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress().filter((email) => email.length < 60),
        async (email) => {
          const logged: unknown[] = [];
          for (const level of ['error', 'log', 'warn', 'info'] as const) {
            vi.spyOn(console, level).mockImplementation((...args) => {
              logged.push(...args);
            });
          }
          const test = createTestApp({ failFor: () => true });
          await requestCode(test, { email, verify_email: '' });

          const text = logged
            .map((arg) =>
              arg instanceof Error
                ? `${arg.name} ${arg.message} ${arg.stack}`
                : typeof arg === 'string'
                  ? arg
                  : JSON.stringify(arg),
            )
            .join(' ')
            .toLowerCase();
          expect(logged.length).toBeGreaterThan(0);
          expect(text).not.toContain(email.trim().toLowerCase());
          vi.restoreAllMocks();
        },
      ),
      { ...SEED, numRuns: 8 },
    );
  });
});
