import { issuer } from '@openauthjs/openauth';
import { OauthError } from '@openauthjs/openauth/error';
import { CodeProvider } from '@openauthjs/openauth/provider/code';
import type { OidcProvider } from '@openauthjs/openauth/provider/oidc';
import type { Provider } from '@openauthjs/openauth/provider/provider';
import type { StorageAdapter } from '@openauthjs/openauth/storage/storage';
import {
  ACCOUNT_DELETING_DESCRIPTION,
  APPLE_REFUSED_DESCRIPTION,
  GOOGLE_UNVERIFIED_DESCRIPTION,
} from '@tvseri.es/constants';
import { subjects, type User } from '@tvseri.es/schemas';
import { authSubject } from '@tvseri.es/utils';
import { Hono } from 'hono';
import { csrf } from 'hono/csrf';
import type { JWTPayload } from 'jose';
import { clientOf } from './lib/allowClient';
import type { AppleCompletion } from './lib/apple/complete';
import { AppleRefused } from './lib/apple/errors';
import {
  APPLE_CALLBACK_PATH,
  readAppleForm,
  withAppleForm,
} from './lib/apple/form';
import { readAppleIdentity } from './lib/apple/identity';
import {
  APPLE_NATIVE,
  type AppleNativeProvider,
  type AppleNativeResult,
  refusalFor,
} from './lib/apple/nativeProvider';
import { renderCodeEmail } from './lib/codeEmail';
import {
  PASSKEY,
  PASSKEY_NATIVE,
  PasskeyNativeProvider,
  PasskeyProvider,
} from './lib/passkeys/provider';
import type { PasskeySignIn } from './lib/passkeys/signIn';
import {
  CONNECTION_IP_HEADER,
  edgeKeyCheck,
  sendSourceFor,
} from './lib/sendLimits';
import { contentSecurityPolicy, FONT } from './ui/assets';
import { CodeUI } from './ui/code';
import { clientHint, doorFor, hintCookie } from './ui/door';
import { lostStateResponse } from './ui/error';
import { changeAddressPage, SelectUI } from './ui/select';

/**
 * Sent by the code page's script with its verify post: a success then answers
 * `{ next }` instead of the 302, so the page can show “Signed in · taking you
 * back” before it leaves.
 */
export const SCRIPT_HEADER = 'x-tvs-js';

type SignedIn = Pick<User, 'id' | 'role'>;

/** A native sign-in that didn't go through, answered as `/token`'s JSON */
type NativeRefusal = Readonly<{
  ok: false;
  error: string;
  description: string;
}>;

/** A provider with no routes and no token grant: Apple before it's set up */
const inert = <Properties>(): Provider<Properties> => ({
  init: () => {},
  type: 'apple',
});

const NO_STORE = { 'Cache-Control': 'no-store' };

type Allow = (
  input: Readonly<{ clientID: string; redirectURI: string }>,
  req: Request,
) => Promise<boolean>;

export type AppConfig = Readonly<{
  /**
   * The account's deletion was asked for (the API's `deletionRequestedAt`).
   * Until the API's queue has deleted it, its address, Apple ID and
   * passkeys still find it; a session for it would be dropped by every
   * client at once, so no way in signs it in.
   */
  accountDeleting: (userId: string) => Promise<boolean>;
  allow: Allow;
  findOrCreateUser: (
    input: Readonly<{ country: string | null; email: string; name?: string }>,
  ) => Promise<Pick<User, 'id' | 'role'>>;
  /** Where the code form's redirect may go: the clients' callback origins */
  formTargets: readonly string[];
  /**
   * The issuer's public origin (`https://auth.<domain>`): the code form is
   * only taken from its own pages. Behind CloudFront the request URL is the
   * function URL, so it's set rather than read from the request.
   */
  issuer: string;
  /** Google's OIDC provider (a local stand-in in the e2e harness) */
  google: ReturnType<typeof OidcProvider>;
  /**
   * Sign in with Apple, only once the owner has set its secrets
   * (infra/auth.ts): until then no page offers it and no route takes it
   */
  apple?: Readonly<{
    /**
     * The website's flow: OpenAuth's Apple OIDC provider, asking for
     * `code id_token` by `form_post` (Apple's rule when it shares the
     * name and email)
     */
    web: ReturnType<typeof OidcProvider>;
    /** The app's own Apple button (`lib/apple/nativeProvider.ts`) */
    native: ReturnType<typeof AppleNativeProvider>;
    /** The website's client at Apple (the Services ID) */
    servicesId: string;
    complete: AppleCompletion;
  }>;
  /**
   * Passkey sign-in (`lib/passkeys`): the sign-in pages' button and
   * autofill, and the app's own passkey on `/token`
   */
  passkeys: PasskeySignIn;
  /** How long a sent code works, in seconds (`CODE_TTL`) */
  codeTtl: number;
  /**
   * A code the app picks for a claim and the sign-in's client instead of a
   * random one, never sent: the App Review demo code (`lib/reviewCode.ts`)
   */
  fixedCode?: (
    claims: Record<string, string>,
    clientID: string | undefined,
  ) => string | undefined;
  /** The ceiling on code emails per UTC day (`DAILY_SENDS`) */
  dailySends: number;
  /** OpenAuth's refresh hook (our patch): re-reads the user's role on a refresh */
  refresh?: (
    input: Readonly<{
      clientID: string;
      properties: Record<string, unknown>;
      type: string;
    }>,
  ) => Promise<Record<string, unknown> | undefined>;
  /**
   * The auth router's edge key: a request carrying it came through
   * CloudFront, so its viewer address counts for the code send cap
   * (`sendSourceFor`). Empty when there's no router (tests, local runs).
   */
  edgeKey: string;
  sendEmail: (
    message: Readonly<{
      html: string;
      recipient: string;
      subject: string;
      text: string;
    }>,
  ) => Promise<void>;
  /** The website on this stage: the auth pages' way back */
  site: string;
  /** Defaults to OpenAuth's `OPENAUTH_STORAGE` (DynamoDB on AWS) */
  storage?: StorageAdapter;
  ttl: Readonly<{ access: number; refresh: number; reuse: number }>;
}>;

// The issuer keeps the sign-in in this cookie from `/authorize` on; without
// it nothing after the start page can finish.
const hasAuthorization = (req: Request) =>
  /(?:^|;\s*)authorization=/.test(req.headers.get('cookie') ?? '');

const YEAR = 60 * 60 * 24 * 365;

const endsSignIn = (res: Response) =>
  res.headers
    .getSetCookie()
    .some((line) => /^authorization=;.*max-age=0/i.test(line));

/**
 * OpenAuth builds its URLs (the discovery document, which CloudFront caches for
 * an hour; the tokens' `iss`; Google's redirect URI) from `x-forwarded-host`,
 * `-proto` and `-port`. Our CloudFront function sets only the host, and a
 * forged port would end up in a cached discovery document and break token
 * checks for every new web and API instance, so the issuer always sees its
 * configured origin.
 * It also gets the connection's own address (`requestContext.http.sourceIp`,
 * from the Lambda adapter's env) for the code send cap, replacing any copy a
 * caller sent.
 */
const atOrigin = (origin: URL) => (req: Request, env: unknown) => {
  const headers = new Headers(req.headers);
  headers.set('x-forwarded-host', origin.host);
  headers.set('x-forwarded-proto', origin.protocol.slice(0, -1));
  headers.delete('x-forwarded-port');
  headers.delete(CONNECTION_IP_HEADER);
  const connection = connectionIp(env);
  if (connection) {
    headers.set(CONNECTION_IP_HEADER, connection);
  }
  return new Request(req, { headers });
};

const connectionIp = (env: unknown): string | undefined => {
  const sourceIp = (
    env as { requestContext?: { http?: { sourceIp?: unknown } } } | undefined
  )?.requestContext?.http?.sourceIp;
  return typeof sourceIp === 'string' ? sourceIp : undefined;
};

/**
 * The auth server: OpenAuth's issuer with our pages, wrapped in a Hono app
 * that adds the security headers to every page, serves the font, lets
 * CloudFront cache the JWKS, and shows the lost-state page when a provider
 * is opened without a sign-in (before a code is sent or Google is opened).
 */
export function createApp(config: AppConfig) {
  const { apple } = config;
  // The ways in the pages draw, `{ key: type }`, for every client: the
  // app's own Apple button has no page
  const providers: Readonly<Record<string, string>> = {
    code: 'code',
    google: 'google',
    ...(apple && { apple: 'apple' }),
  };
  const csp = contentSecurityPolicy(config.formTargets);
  const toIssuer = atOrigin(new URL(config.issuer));
  const checkEdgeKey = edgeKeyCheck(config.edgeKey);
  // Where a request comes from, for the code sends' and passkey tries' caps
  const sourceOf = sendSourceFor(config.edgeKey);

  /**
   * The website's Apple sign-in, after OpenAuth's provider checked the
   * identity token: the code Apple posted with it is traded and the account
   * found or made. A refusal goes to the client's callback as access_denied.
   */
  const appleWebUser = async (
    payload: JWTPayload,
    req: Request,
    country: string | null,
  ): Promise<SignedIn> => {
    const form = readAppleForm(req);
    try {
      if (!apple || !form.code) {
        throw new AppleRefused('Apple sent no authorization code');
      }
      return await apple.complete({
        clientId: apple.servicesId,
        code: form.code,
        country,
        identity: readAppleIdentity(payload),
        name: form.name,
        redirectUri: `${config.issuer}${APPLE_CALLBACK_PATH}`,
      });
    } catch (error) {
      if (error instanceof AppleRefused) {
        console.error('Apple sign-in refused', error.message);
        throw new OauthError('access_denied', APPLE_REFUSED_DESCRIPTION);
      }
      throw error;
    }
  };

  /**
   * A native sign-in (the app's Apple button, its passkey) answered as JSON
   * like the code exchange, with `expires_in`, which OpenAuth's
   * client_credentials answer lacks
   */
  const answerApp = async (
    done: SignedIn | NativeRefusal,
    signIn: (user: SignedIn) => Promise<Response>,
  ): Promise<Response> => {
    if ('ok' in done) {
      return Response.json(
        { error: done.error, error_description: done.description },
        {
          headers: NO_STORE,
          status: done.error === 'temporarily_unavailable' ? 503 : 400,
        },
      );
    }
    let signedIn: Response;
    try {
      signedIn = await signIn(done);
    } catch (error) {
      if (!(error instanceof OauthError)) {
        throw error;
      }
      return Response.json(
        { error: error.error, error_description: error.description },
        { headers: NO_STORE, status: 400 },
      );
    }
    const tokens: unknown = await signedIn.json();
    return Response.json(
      {
        ...(typeof tokens === 'object' && tokens),
        expires_in: config.ttl.access,
      },
      { headers: NO_STORE },
    );
  };

  /** The app's own Apple button: Apple's code traded, the account found or made */
  const appleAppUser = async (
    result: AppleNativeResult,
    country: string | null,
  ): Promise<SignedIn | NativeRefusal> => {
    if (!result.ok) {
      return result;
    }
    try {
      if (!apple) {
        throw new AppleRefused('Sign in with Apple is off');
      }
      return await apple.complete({
        clientId: result.clientId,
        code: result.code,
        country,
        identity: result.identity,
        name: result.name,
      });
    } catch (error) {
      return refusalFor(error);
    }
  };

  const issuerApp = issuer({
    allow: config.allow,
    // UnknownStateError: typed @internal in OpenAuth, but the issuer calls it
    error: async (_error, req) =>
      lostStateResponse(config.site, clientHint(req)),
    providers: {
      // Off until configured: no routes, no token grant
      apple: apple?.web ?? inert<Readonly<{ id: JWTPayload }>>(),
      code: CodeProvider({
        ...CodeUI({
          codeTtl: config.codeTtl,
          providers,
          sendCode: async (claims, code) => {
            const recipient = claims.email ?? '';
            const message = renderCodeEmail({ code, ttl: config.codeTtl });
            await config.sendEmail({ ...message, recipient });
          },
          site: config.site,
        }),
        // The patch's send caps beyond one address: per network and per day
        dailySends: config.dailySends,
        // The patch's fixed code, checked against the authorization's client
        fixedCode: config.fixedCode,
        source: sourceOf,
        // The patch's expiry: the same value the email and the page say
        ttl: config.codeTtl,
      }),
      google: config.google,
      [APPLE_NATIVE]: apple?.native ?? inert<AppleNativeResult>(),
      [PASSKEY]: PasskeyProvider(config.passkeys, sourceOf),
      [PASSKEY_NATIVE]: PasskeyNativeProvider(config.passkeys),
    },
    refresh: config.refresh,
    select: SelectUI({ providers, site: config.site }),
    storage: config.storage,
    subjects,
    success: async (ctx, value, req) => {
      const country = req.headers.get('cloudfront-viewer-country');
      // The subject stays the hash of `{ id, role }` (`authSubject`), where
      // account deletion finds the refresh rows; the sign-in time rides
      // beside it and a refresh copies it
      const signIn = async (user: SignedIn) => {
        if (await config.accountDeleting(user.id)) {
          throw new OauthError('access_denied', ACCOUNT_DELETING_DESCRIPTION);
        }
        return ctx.subject(
          'user',
          {
            id: user.id,
            role: user.role,
            signedInAt: Math.floor(Date.now() / 1000),
          },
          { subject: await authSubject(user.id, user.role) },
        );
      };

      if (value.provider === APPLE_NATIVE) {
        return answerApp(await appleAppUser(value, country), signIn);
      }
      if (value.provider === PASSKEY_NATIVE) {
        return answerApp(value.ok ? value.user : value, signIn);
      }

      let user: SignedIn;
      // Emails are normalised by the user lookup (lib/db/user.ts)
      if (value.provider === 'apple') {
        user = await appleWebUser(value.id, req, country);
      } else if (value.provider === PASSKEY) {
        user = value.user;
      } else if (value.provider === 'google') {
        if (!value.id.email_verified || typeof value.id.email !== 'string') {
          throw new OauthError('access_denied', GOOGLE_UNVERIFIED_DESCRIPTION);
        }
        user = await config.findOrCreateUser({
          country,
          email: value.id.email,
          name: typeof value.id.name === 'string' ? value.id.name : undefined,
        });
      } else if (value.provider === 'code' && value.claims.email) {
        user = await config.findOrCreateUser({
          country,
          email: value.claims.email,
        });
      } else {
        throw new Error('Invalid provider');
      }

      const response = await signIn(user);
      const next = response.headers.get('location');
      // The pages' script (the code page, a passkey): the redirect as data (same origin only; the
      // cookies the issuer cleared are on the context and still go out)
      if (req.headers.get(SCRIPT_HEADER) === '1' && next) {
        return Response.json(
          { next },
          { headers: { 'Cache-Control': 'no-store' } },
        );
      }
      return response;
    },
    ttl: config.ttl,
  });

  return (
    new Hono()
      .use('*', async (c, next) => {
        // A cheap header check on every request, so any page shows whether
        // the router's edge key arrives
        checkEdgeKey(c.req.raw);
        await next();
        // The issuer dropped its authorization: the sign-in is over (a
        // success or an error sent to the client), and an app's page hint
        // goes with it, so a later lost page here is the website's again
        if (clientHint(c.req.raw) && endsSignIn(c.res)) {
          c.res.headers.append('Set-Cookie', hintCookie(undefined, c.req.raw));
        }
        if (c.res.headers.get('content-type')?.startsWith('text/html')) {
          c.res.headers.set('Content-Security-Policy', csp);
          c.res.headers.set('X-Content-Type-Options', 'nosniff');
          c.res.headers.set('X-Frame-Options', 'DENY');
          c.res.headers.set(
            'Referrer-Policy',
            'strict-origin-when-cross-origin',
          );
          // The issuer is only ever served over https (CloudFront)
          c.res.headers.set('Strict-Transport-Security', 'max-age=31536000');
        }
      })
      // The JWKS and the discovery document only change when keys are added
      // (old keys stay valid), so let CloudFront cache them: token verifiers
      // (cold API containers, new Vercel instances) then get them from the
      // edge instead of a possibly cold issuer.
      .use('/.well-known/*', async (c, next) => {
        await next();
        if (c.req.method === 'GET' && c.res.ok) {
          c.header('Cache-Control', 'public, max-age=3600');
        }
      })
      // The font's path carries its hash: CloudFront and browsers keep it a year
      .get(FONT.path, (c) =>
        c.body(FONT.body, 200, {
          'Cache-Control': `public, max-age=${YEAR}, immutable`,
          'Content-Type': 'font/woff2',
        }),
      )
      // A provider opened without a sign-in in this browser (another browser,
      // cookies cleared, older than a day, a bookmarked URL) can't finish:
      // say so now instead of after the email or Google.
      .use(
        `/:provider{${Object.keys(providers).join('|')}}/authorize`,
        async (c, next) => {
          if (!hasAuthorization(c.req.raw)) {
            return lostStateResponse(config.site, clientHint(c.req.raw));
          }
          await next();
        },
      )
      // The code form's posts come from the auth pages only: a matching
      // Origin, or Sec-Fetch-Site same-origin. /token and /revoke are called
      // by servers without an Origin and stay outside.
      .use('/code/*', csrf({ origin: config.issuer }))
      .use(`/${PASSKEY}/*`, csrf({ origin: config.issuer }))
      // “Change” on the code page: the start page with the address put back.
      // The issuer's GET would forget it, and a URL would put it in a log.
      .post('/code/authorize', async (c, next) => {
        const form = await c.req.raw
          .clone()
          .formData()
          .catch(() => undefined);
        if (form?.get('action') !== 'change') {
          return next();
        }
        const email = form.get('email');
        return changeAddressPage({
          door: doorFor(config.site, clientHint(c.req.raw)),
          email: typeof email === 'string' ? email : '',
          providers,
        });
      })
      // The pages' client hint (ui/door.ts), on every sign-in the issuer
      // accepted: kept for a native client as long as the authorization,
      // cleared for any other, so an app's sign-in never changes the
      // website's pages in the same browser
      .get('/authorize', async (c, next) => {
        await next();
        if (c.res.status >= 400) {
          return;
        }
        const clientID = c.req.query('client_id');
        if (clientOf(clientID)?.native) {
          c.res.headers.append('Set-Cookie', hintCookie(clientID, c.req.raw));
        } else if (clientHint(c.req.raw)) {
          c.res.headers.append('Set-Cookie', hintCookie(undefined, c.req.raw));
        }
      })
      // `mount` (not `route`) keeps the issuer's own error handling
      .mount('/', async (req, ...rest) =>
        issuerApp.fetch(toIssuer(await withAppleForm(req), rest[0]), ...rest),
      )
  );
}
