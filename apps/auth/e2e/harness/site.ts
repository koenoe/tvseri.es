import { authNoticeFor } from '@tvseri.es/constants';
import { APPLE_ISSUER } from '@tvseri.es/utils/apple';
import { Hono } from 'hono';
import { createLocalJWKSet } from 'jose';

import { fakeGoogleKey } from '../../src/testing/fakeGoogle';
import { authorizeUrl, createTestApp } from '../../src/testing/testApp';
import { doorFor } from '../../src/ui/door';
import { htmlPage } from '../../src/ui/page';
import { StartPage } from '../../src/ui/start';

/**
 * The e2e harness: the real auth app (pages, issuer, patched code provider)
 * on a local port with stand-ins for everything outside it:
 * - a mailbox instead of SES (`/__test/mail`), `down@…` addresses fail;
 * - a Google at `/fake-google` (discovery, JWKS, a chooser that posts an
 *   id_token, an unverified one, or a cancel back);
 * - an Apple at `/fake-apple` (discovery and JWKS only), so the pages draw
 *   Apple as a configured stage does;
 * - the site's callback at `/api/auth/callback`, doing what the real one
 *   does with `access_denied` (restart with `?notice=`), else showing what
 *   it got;
 * - `/start` to begin a sign-in like the site's login route;
 * - `/__test/passkey` to put a passkey on an account, as Settings would
 *   (`{ userId, id, publicKey }`, the key as base64url COSE).
 * Never deployed: built and served by `serve.ts`.
 */
export function createHarness(origin: string) {
  const googleIssuer = `${origin}/fake-google`;
  const appleIssuer = `${origin}/fake-apple`;
  // Apple's tokens name Apple, whichever server hands out the keys
  const apple = fakeGoogleKey(APPLE_ISSUER, 'apple');
  const test = createTestApp({
    apple: {
      issuer: appleIssuer,
      keys: createLocalJWKSet({ keys: [apple.jwk] }),
    },
    failFor: (email) => email.startsWith('down@'),
    googleIssuer,
    issuer: origin,
    site: `${origin}/site`,
  });

  const { idToken, jwk } = fakeGoogleKey(googleIssuer);

  return (
    new Hono()
      .get('/start', (c) => {
        const notice = c.req.query('notice');
        return c.redirect(authorizeUrl(origin, notice ? { notice } : {}));
      })
      .get('/api/auth/callback', (c) => {
        // As the website's callback does
        const notice = authNoticeFor(
          c.req.query('error') ?? null,
          c.req.query('error_description') ?? null,
        );
        if (notice) {
          return c.redirect(`/start?notice=${notice}`);
        }
        return c.html(
          `<!doctype html><title>Site callback</title><h1>Site callback</h1><pre id="query">${JSON.stringify(c.req.queries())}</pre>`,
        );
      })
      // The start page with four providers: the layout follows the issuer's
      // list, so render it with a longer one
      .get('/__test/start-4', () =>
        htmlPage(
          StartPage({
            door: doorFor(`${origin}/site`, undefined),
            providers: {
              apple: 'apple',
              code: 'code',
              discord: 'discord',
              github: 'github',
              google: 'google',
            },
          }),
        ),
      )
      .get('/site', (c) =>
        c.html('<!doctype html><title>Site</title><h1>Site home</h1>'),
      )
      .get('/fake-google/.well-known/openid-configuration', (c) =>
        c.json({
          authorization_endpoint: `${googleIssuer}/authorize`,
          issuer: googleIssuer,
          jwks_uri: `${googleIssuer}/jwks`,
        }),
      )
      .get('/fake-google/jwks', (c) => c.json({ keys: [jwk] }))
      .get('/fake-apple/.well-known/openid-configuration', (c) =>
        c.json({
          authorization_endpoint: `${appleIssuer}/authorize`,
          issuer: APPLE_ISSUER,
          jwks_uri: `${appleIssuer}/jwks`,
        }),
      )
      .get('/fake-apple/jwks', (c) => c.json({ keys: [apple.jwk] }))
      .get('/fake-google/authorize', (c) => {
        const redirect = c.req.query('redirect_uri') ?? '';
        const nonce = c.req.query('nonce') ?? '';
        const state = c.req.query('state') ?? '';
        const form = (
          label: string,
          fields: Readonly<Record<string, string>>,
        ) =>
          `<form method="post" action="${redirect}">${Object.entries(fields)
            .map(([k, v]) => `<input type="hidden" name="${k}" value="${v}">`)
            .join('')}<button>${label}</button></form>`;
        return c.html(
          `<!doctype html><title>Fake Google</title><h1>Choose an account</h1>${form(
            'Continue as Ana',
            {
              id_token: idToken({
                email: 'ana@example.com',
                email_verified: true,
                name: 'Ana',
                nonce,
              }),
              state,
            },
          )}${form('Unverified account', {
            id_token: idToken({
              email: 'ben@example.com',
              email_verified: false,
              nonce,
            }),
            state,
          })}${form('Cancel', { error: 'access_denied', state })}`,
        );
      })
      .post('/__test/passkey', async (c) => {
        const body: unknown = await c.req.json();
        const { id, publicKey, userId } =
          typeof body === 'object' && body !== null
            ? (body as Record<string, unknown>)
            : {};
        if (
          typeof id !== 'string' ||
          typeof publicKey !== 'string' ||
          typeof userId !== 'string'
        ) {
          return c.json({ error: 'bad passkey' }, 400);
        }
        test.users.set(`${userId}@example.com`, {
          createdAt: new Date().toISOString(),
          id: userId,
        });
        test.addPasskey(userId, {
          id,
          publicKey: new Uint8Array(Buffer.from(publicKey, 'base64url')),
        });
        return c.json({ ok: true });
      })
      .get('/__test/mail', (c) => {
        const to = c.req.query('to') ?? '';
        const last = test.mail.filter((m) => m.recipient === to).at(-1);
        return last ? c.json(last) : c.json({ error: 'none' }, 404);
      })
      .get('/__test/mail.html', (c) => {
        const to = c.req.query('to') ?? '';
        const last = test.mail.filter((m) => m.recipient === to).at(-1);
        return last ? c.html(last.html) : c.text('none', 404);
      })
      .mount('/', test.app.fetch)
  );
}
