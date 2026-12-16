import { OidcProvider } from '@openauthjs/openauth/provider/oidc';
import { MemoryStorage } from '@openauthjs/openauth/storage/memory';
import type { StorageAdapter } from '@openauthjs/openauth/storage/storage';

import type { StoredPasskey } from '@tvseri.es/utils/passkeys';
import type { JWTVerifyGetKey } from 'jose';

import { type AppConfig, createApp } from '../app';
import { clientOf } from '../lib/allowClient';
import type { AppleAccounts } from '../lib/apple/accounts';
import { createAppleCompletion } from '../lib/apple/complete';
import { AppleRefused, AppleUnavailable } from '../lib/apple/errors';
import type { AppleCodeExchange } from '../lib/apple/exchange';
import { AppleNativeProvider } from '../lib/apple/nativeProvider';
import { appleWebOptions } from '../lib/apple/web';
import { CODE_TTL } from '../lib/codeLifetime';
import {
  createPasskeySignIn,
  type PasskeyAccounts,
} from '../lib/passkeys/signIn';
import { DAILY_SENDS } from '../lib/sendLimits';
import { FAKE_GOOGLE_CLIENT_ID } from './fakeGoogle';

export type SentMail = Readonly<{
  html: string;
  recipient: string;
  subject: string;
  text: string;
}>;

const LOCAL = new Set(['localhost', '127.0.0.1']);

/** The edge key the test app trusts, as the auth router would send it */
export const TEST_EDGE_KEY = 'test-edge-key';

/**
 * Any local callback on a client's own path, like a non-production stage
 * (the iOS app's too, which a real stage refuses)
 */
const allowLocal: AppConfig['allow'] = async ({ clientID, redirectURI }) => {
  const url = new URL(redirectURI);
  return LOCAL.has(url.hostname) && url.pathname === clientOf(clientID)?.path;
};

/** The website's client at the stand-in Apple */
export const TEST_SERVICES_ID = 'es.tvseri.test.web';

/**
 * The stand-in Apple's token endpoint: a code names its owner
 * (`code:<sub>`); `refused` is a code Apple refuses, `down` an Apple that
 * doesn't answer
 */
const fakeAppleExchange: AppleCodeExchange = async ({ code }) => {
  if (code === 'refused') {
    throw new AppleRefused('Apple refused the code: invalid_grant');
  }
  if (code === 'down') {
    throw new AppleUnavailable('Apple’s token endpoint answered 503');
  }
  const sub = code.replace(/^code:/, '');
  return { refreshToken: `apple-refresh:${sub}`, sub };
};

export type KeptAppleToken = Readonly<{
  clientId: string;
  refreshToken: string;
  sub: string;
  userId: string;
}>;

/**
 * The real app (pages, issuer, patched code provider) with stand-ins for
 * AWS: memory storage, a mailbox instead of SES, users in a map, and a
 * Google that points at `googleIssuer` (the e2e harness serves one there).
 * Shared by the unit tests and the e2e harness.
 */
export function createTestApp(
  options: Readonly<{
    /** OpenAuth's `allow` (local callbacks on each client's path otherwise) */
    allow?: AppConfig['allow'];
    /** The daily ceiling on code emails (`DAILY_SENDS` otherwise) */
    dailySends?: number;
    /** Addresses whose send throws (SES down) */
    failFor?: (email: string) => boolean;
    /** The App Review code hook (`lib/reviewCode.ts`) */
    fixedCode?: AppConfig['fixedCode'];
    googleIssuer?: string;
    /** The issuer's origin, the one the code form may be posted from */
    issuer?: string;
    /** The issuer's refresh hook (the real one re-reads the role) */
    refresh?: AppConfig['refresh'];
    site?: string;
    /** The issuer storage (a fresh memory storage otherwise) */
    storage?: StorageAdapter;
    /**
     * Sign in with Apple, set up: a stand-in Apple's issuer (discovery and
     * JWKS, `startFakeOidc`) for the website, and the keys the app's
     * identity tokens are checked against. Off without it.
     */
    apple?: Readonly<{ issuer: string; keys: JWTVerifyGetKey }>;
  }> = {},
) {
  const mail: SentMail[] = [];
  const users = new Map<
    string,
    { createdAt: string; id: string; name?: string }
  >();
  // Users whose deletion was asked for (the API's `deletionRequestedAt`)
  const deleting = new Set<string>();
  const appleClaims = new Map<string, string>();
  const appleTokens: KeptAppleToken[] = [];
  const site = options.site ?? 'https://www.example.com';
  const storage = options.storage ?? MemoryStorage();

  const findOrCreateUser: AppConfig['findOrCreateUser'] = async ({
    email,
    name,
  }) => {
    const key = email.trim().toLowerCase();
    let user = users.get(key);
    if (!user) {
      user = {
        createdAt: new Date().toISOString(),
        id: `user-${users.size + 1}`,
        name,
      };
      users.set(key, user);
    }
    return { id: user.id, role: 'user' };
  };

  const appleAccounts: AppleAccounts = {
    claim: async (sub, userId, replacing) => {
      const held = appleClaims.get(sub);
      if (held !== undefined && held !== replacing) {
        return false;
      }
      appleClaims.set(sub, userId);
      return true;
    },
    findClaim: async (sub) => appleClaims.get(sub),
    findOrCreateUser,
    findUser: async (userId) =>
      [...users.values()].some(({ id }) => id === userId)
        ? { id: userId, role: 'user' }
        : null,
  };

  const apple: AppConfig['apple'] = options.apple && {
    complete: createAppleCompletion({
      accounts: appleAccounts,
      exchange: fakeAppleExchange,
      keepToken: async (kept) => {
        appleTokens.push(kept);
      },
    }),
    native: AppleNativeProvider({ keys: options.apple.keys }),
    servicesId: TEST_SERVICES_ID,
    web: OidcProvider({
      ...appleWebOptions(TEST_SERVICES_ID),
      issuer: options.apple.issuer,
      type: 'apple',
    }),
  };

  // Passkeys by id, as the API keeps them (claim and entry in one here)
  const passkeys = new Map<
    string,
    { passkey: StoredPasskey; userId: string }
  >();
  const userById = (userId: string) =>
    [...users.values()].some(({ id }) => id === userId)
      ? { id: userId, role: 'user' as const }
      : null;
  const passkeyAccounts: PasskeyAccounts = {
    find: async (id) => passkeys.get(id),
    findUser: async (userId) => userById(userId),
    recordUse: async (userId, id, { at, from, to }) => {
      const held = passkeys.get(id);
      if (held?.userId !== userId || held.passkey.counter !== from) {
        return false;
      }
      passkeys.set(id, {
        passkey: { ...held.passkey, counter: to, lastUsedAt: at },
        userId,
      });
      return true;
    },
  };
  const issuerOrigin = new URL(options.issuer ?? 'http://localhost');

  const app = createApp({
    accountDeleting: async (userId) => deleting.has(userId),
    allow: options.allow ?? allowLocal,
    apple,
    codeTtl: CODE_TTL,
    dailySends: options.dailySends ?? DAILY_SENDS,
    edgeKey: TEST_EDGE_KEY,
    findOrCreateUser,
    fixedCode: options.fixedCode,
    formTargets: ['http://localhost:*', 'http://127.0.0.1:*'],
    google: OidcProvider({
      clientID: FAKE_GOOGLE_CLIENT_ID,
      issuer: options.googleIssuer ?? 'http://127.0.0.1:9/google',
      scopes: ['openid', 'email', 'profile'],
      type: 'google',
    }),
    issuer: options.issuer ?? 'http://localhost',
    passkeys: createPasskeySignIn({
      accounts: passkeyAccounts,
      challengeKey: 'test-passkey-challenge-key',
      // The pages' origin, and the app's (`https://<rp id>`)
      rp: {
        id: issuerOrigin.hostname,
        origins: [issuerOrigin.origin, `https://${issuerOrigin.hostname}`],
      },
    }),
    refresh: options.refresh,
    sendEmail: async (message) => {
      if (options.failFor?.(message.recipient)) {
        // As SES words a refused recipient: the address is in the message
        throw Object.assign(
          new Error(
            `Email address is not verified. The following identities failed the check in region EU-WEST-2: ${message.recipient}`,
          ),
          { name: 'MessageRejected' },
        );
      }
      mail.push(message);
    },
    site,
    storage,
    ttl: { access: 600, refresh: 86_400, reuse: 300 },
  });

  const lastCode = (email: string) => {
    const last = mail.filter((m) => m.recipient === email).at(-1);
    return last?.subject.match(/: (\d{6})$/)?.[1];
  };

  /** A passkey on a user's account, as Settings adds it */
  const addPasskey = (
    userId: string,
    passkey: Readonly<{ id: string; publicKey: Uint8Array }>,
    extra: Partial<StoredPasskey> = {},
  ) => {
    passkeys.set(passkey.id, {
      passkey: {
        backedUp: true,
        counter: 0,
        createdAt: new Date().toISOString(),
        deviceType: 'multiDevice',
        name: 'iPhone',
        publicKey: passkey.publicKey,
        transports: ['internal', 'hybrid'],
        ...extra,
      },
      userId,
    });
  };

  /** Asks for an account's deletion, as Settings does */
  const requestDeletion = (email: string) => {
    const user = users.get(email.trim().toLowerCase());
    if (user) {
      deleting.add(user.id);
    }
  };

  return {
    addPasskey,
    app,
    appleClaims,
    appleTokens,
    lastCode,
    mail,
    passkeys,
    requestDeletion,
    storage,
    users,
  };
}

/** An authorize URL for the website client with PKCE, like the site sends */
export const authorizeUrl = (
  origin: string,
  extra: Readonly<Record<string, string>> = {},
) => {
  const url = new URL('/authorize', origin);
  url.search = new URLSearchParams({
    client_id: 'website',
    code_challenge: 'Fh0NsGvxFsI8Iqsco-Cq6oalKBUdLTp_g9yH6nmXl0g',
    code_challenge_method: 'S256',
    redirect_uri: `${origin}/api/auth/callback`,
    response_type: 'code',
    state: 'state-1',
    ...extra,
  }).toString();
  return url.toString();
};
