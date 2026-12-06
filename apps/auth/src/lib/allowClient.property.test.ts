import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { clientsFor, createAllowClient } from './allowClient';

const SEED = { seed: 20261130 };
const DOMAIN = 'example.com';
const CLIENTS: Readonly<
  Record<string, Readonly<{ host: string; path: string }>>
> = {
  dashboard: { host: `dashboard.${DOMAIN}`, path: '/' },
  ios: { host: `www.${DOMAIN}`, path: '/sign-in/ios' },
  website: { host: `www.${DOMAIN}`, path: '/api/auth/callback' },
};

const clientIdArb = fc.oneof(
  { arbitrary: fc.constantFrom('website', 'dashboard', 'ios'), weight: 6 },
  fc.constantFrom(
    '__proto__',
    'constructor',
    'toString',
    'hasOwnProperty',
    'Website',
    '',
  ),
  fc.string(),
);

/** Mostly `usual`, sometimes one of `others`: most cases sit next to an allowed one */
const mostly = <T>(usual: T, others: ReadonlyArray<T>): fc.Arbitrary<T> =>
  fc.oneof(
    { arbitrary: fc.constant(usual), weight: 6 },
    { arbitrary: fc.constantFrom(...others), weight: 1 },
  );

/**
 * A redirect URI from its parts, so the rule can be checked part by part;
 * each part is usually right for the client (or for a local run)
 */
const redirectFor = (clientID: string) => {
  const client = CLIENTS[clientID] ?? { host: `www.${DOMAIN}`, path: '/' };
  const local = fc.boolean();
  return local.chain((isLocal) =>
    fc.record({
      hash: mostly('', ['#', '#x']),
      host: mostly(isLocal ? 'localhost' : client.host, [
        `WWW.${DOMAIN.toUpperCase()}`,
        `dashboard.${DOMAIN}`,
        `www.${DOMAIN}`,
        '127.0.0.1',
        `www.${DOMAIN}.evil.example`,
        `evil-www.${DOMAIN}`,
        'example.org',
        '[::1]',
      ]),
      path: mostly(client.path, [
        '/api/auth/callback',
        '/',
        '/sign-in/ios',
        '/api/auth/callback/',
        '/x',
        '',
      ]),
      port: mostly(isLocal ? ':3000' : '', ['', ':443', ':80', ':3000']),
      query: mostly('', ['?', '?next=/']),
      scheme: mostly(isLocal ? 'http' : 'https', [
        'https',
        'http',
        'javascript',
        'ftp',
      ]),
      userinfo: mostly('', ['user@', 'user:pass@']),
    }),
  );
};

const paramsArb = fc.record({
  challenge: mostly<string | null>(
    'Fh0NsGvxFsI8Iqsco-Cq6oalKBUdLTp_g9yH6nmXl0g',
    ['', null],
  ),
  method: mostly<string | null>('S256', ['plain', 's256', null]),
  responseType: mostly<string | null>('code', [
    'token',
    'code token',
    '',
    null,
  ]),
});

type Parts =
  ReturnType<typeof redirectFor> extends fc.Arbitrary<infer T> ? T : never;

/** The rule, read from the parts instead of a parsed URL */
function expectedAllowed(
  clientID: string,
  parts: Parts,
  production: boolean,
): boolean {
  if (!['website', 'dashboard', 'ios'].includes(clientID)) {
    return false;
  }
  const client = CLIENTS[clientID];
  if (!client) {
    return false;
  }
  const host = parts.host.toLowerCase();
  const defaultPort =
    (parts.scheme === 'https' && parts.port === ':443') ||
    (parts.scheme === 'http' && parts.port === ':80') ||
    parts.port === '';
  const ownHost =
    parts.scheme === 'https' && host === client.host && defaultPort;
  // A native app's callback is never a local server
  const localHost =
    !production &&
    clientID !== 'ios' &&
    parts.scheme === 'http' &&
    (host === 'localhost' || host === '127.0.0.1');
  // An empty path on an http(s) URL is `/`
  const path = parts.path || '/';
  return (
    (ownHost || localHost) &&
    path === client.path &&
    parts.userinfo === '' &&
    parts.query.length <= 1 &&
    parts.hash.length <= 1
  );
}

describe('createAllowClient: properties (auth-26)', () => {
  it('allows exactly a known client’s exact redirect URI, with S256 PKCE and the code flow', async () => {
    await fc.assert(
      fc.asyncProperty(
        clientIdArb.chain((clientID) =>
          fc.tuple(fc.constant(clientID), redirectFor(clientID)),
        ),
        paramsArb,
        fc.boolean(),
        async ([clientID, parts], params, production) => {
          const allow = createAllowClient({ domain: DOMAIN, production });
          const redirectURI = `${parts.scheme}://${parts.userinfo}${parts.host}${parts.port}${parts.path}${parts.query}${parts.hash}`;
          const url = new URL('https://auth.example.com/authorize');
          if (params.responseType !== null) {
            url.searchParams.set('response_type', params.responseType);
          }
          if (params.method !== null) {
            url.searchParams.set('code_challenge_method', params.method);
          }
          if (params.challenge !== null) {
            url.searchParams.set('code_challenge', params.challenge);
          }

          const allowed = await allow(
            { clientID, redirectURI },
            new Request(url),
          );

          const flowOk =
            params.responseType === 'code' &&
            params.method === 'S256' &&
            !!params.challenge;
          expect(allowed).toBe(
            flowOk && expectedAllowed(clientID, parts, production),
          );
          // Production never takes a non-https or foreign redirect
          if (production && allowed) {
            const parsed = new URL(redirectURI);
            expect(parsed.protocol).toBe('https:');
            expect([`www.${DOMAIN}`, `dashboard.${DOMAIN}`]).toContain(
              parsed.host,
            );
          }
        },
      ),
      { ...SEED, numRuns: 1000 },
    );
  });

  it('sends the website back to the callback path the web app serves (auth-23)', () => {
    fc.assert(
      fc.property(fc.domain(), (domain) => {
        expect(clientsFor(domain).website).toEqual({
          host: `www.${domain}`,
          path: '/api/auth/callback',
        });
      }),
      { ...SEED, numRuns: 50 },
    );
  });
});
