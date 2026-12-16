import { AppleOidcProvider } from '@openauthjs/openauth/provider/apple';
import { GoogleOidcProvider } from '@openauthjs/openauth/provider/google';
import { ISSUER_TTL } from '@tvseri.es/constants';
import {
  APPLE_KEYS_URL,
  APPLE_SERVICES_ID,
  appleKeyFrom,
  createAppleClientSecrets,
} from '@tvseri.es/utils/apple';
import { sendEmail } from '@tvseri.es/utils/email';
import { handle } from 'hono/aws-lambda';
import { createRemoteJWKSet } from 'jose';
import { Resource } from 'sst';

import { type AppConfig, createApp } from './app';
import { createAppleCompletion } from './lib/apple/complete';
import { createAppleCodeExchange } from './lib/apple/exchange';
import { AppleNativeProvider } from './lib/apple/nativeProvider';
import { appleWebOptions } from './lib/apple/web';
import {
  allowClient,
  CLIENT_ORIGINS,
  ISSUER_ORIGIN,
  PASSKEY_RELYING_PARTY,
  SITE_URL,
} from './lib/clients';
import { CODE_TTL } from './lib/codeLifetime';
import { claimApple, findAppleClaim, keepAppleToken } from './lib/db/apple';
import { passkeyAccounts } from './lib/db/passkeys';
import { createUser, findUser, isDeletionRequested } from './lib/db/user';
import { createPasskeySignIn } from './lib/passkeys/signIn';
import { createRefreshProperties } from './lib/refresh';
import { createReviewCode } from './lib/reviewCode';
import { DAILY_SENDS } from './lib/sendLimits';

/**
 * A linked value, or '' when the link doesn't resolve, so a missing one
 * turns its feature off instead of stopping sign-in: the edge key only
 * sharpens the code send cap (sends count by connection, and the app logs
 * AUTH EDGE KEY MISSING), the review code and Apple stay off.
 */
const readLinked = (read: () => string) => {
  try {
    return read();
  } catch {
    return '';
  }
};

const ttl =
  ISSUER_TTL[Resource.App.stage === 'production' ? 'production' : 'other'];

const findOrCreateUser = async (
  input: Readonly<{ email: string; name?: string; country: string | null }>,
) => {
  const user = await findUser({ email: input.email });
  if (user) {
    return user;
  }

  try {
    return await createUser(input);
  } catch (error) {
    // A parallel sign-in created the user in the meantime
    const existing =
      error instanceof Error && error.message === 'UserAlreadyExists'
        ? await findUser({ email: input.email })
        : null;
    if (existing) {
      return existing;
    }
    throw error;
  }
};

/**
 * Sign in with Apple once the stage has Apple's key (infra/secrets.ts; CI
 * sets production's); until then every page and route goes without it
 */
const appleSignIn = (): AppConfig['apple'] => {
  const key = appleKeyFrom({
    keyId: readLinked(() => Resource.AppleKeyId.value),
    privateKeyBase64: readLinked(() => Resource.ApplePrivateKeyBase64.value),
  });
  if (!key) {
    return undefined;
  }
  return {
    complete: createAppleCompletion({
      accounts: {
        claim: claimApple,
        findClaim: findAppleClaim,
        findOrCreateUser,
        findUser: (userId) => findUser({ userId }),
      },
      exchange: createAppleCodeExchange(createAppleClientSecrets(key)),
      keepToken: keepAppleToken,
    }),
    // Re-read when a token names a key it doesn't have (Apple rotates them)
    native: AppleNativeProvider({
      keys: createRemoteJWKSet(new URL(APPLE_KEYS_URL)),
    }),
    servicesId: APPLE_SERVICES_ID,
    web: AppleOidcProvider(appleWebOptions(APPLE_SERVICES_ID)),
  };
};

const app = createApp({
  accountDeleting: isDeletionRequested,
  allow: allowClient,
  apple: appleSignIn(),
  codeTtl: CODE_TTL,
  dailySends: DAILY_SENDS,
  edgeKey: readLinked(() => Resource.AuthEdgeKey.value),
  findOrCreateUser,
  fixedCode: createReviewCode({
    production: Resource.App.stage === 'production',
    value: readLinked(() => Resource.AppReviewCode.value),
  }),
  formTargets: CLIENT_ORIGINS,
  google: GoogleOidcProvider({
    clientID: Resource.GoogleClientId.value,
    scopes: ['openid', 'email', 'profile'],
  }),
  issuer: ISSUER_ORIGIN,
  passkeys: createPasskeySignIn({
    accounts: passkeyAccounts,
    challengeKey: Resource.PasskeyChallengeKey.value,
    rp: PASSKEY_RELYING_PARTY,
  }),
  // A role changed in the database reaches the next refreshed token
  refresh: createRefreshProperties((userId) => findUser({ userId })),
  sendEmail: ({ html, recipient, subject, text }) =>
    sendEmail({ html, recipient, sender: 'auth', subject, text }),
  site: SITE_URL,
  ttl,
});

export const handler = handle(app);
