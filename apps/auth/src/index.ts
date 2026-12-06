import { GoogleOidcProvider } from '@openauthjs/openauth/provider/google';
import { ISSUER_TTL } from '@tvseri.es/constants';
import { handle } from 'hono/aws-lambda';
import { Resource } from 'sst';

import { createApp } from './app';
import {
  allowClient,
  CLIENT_ORIGINS,
  ISSUER_ORIGIN,
  REVIEW_ADDRESS,
  SITE_URL,
} from './lib/clients';
import { CODE_TTL } from './lib/codeLifetime';
import { createUser, findUser } from './lib/db/user';
import { sendEmail } from './lib/email';
import { createRefreshProperties } from './lib/refresh';
import { createReviewCode } from './lib/reviewCode';
import { DAILY_SENDS } from './lib/sendLimits';

// The edge key only sharpens the code send cap: if its link doesn't resolve,
// sign-in still works (sends count by connection, and the app logs
// AUTH EDGE KEY MISSING) instead of the issuer failing to start.
const readEdgeKey = () => {
  try {
    return Resource.AuthEdgeKey.value;
  } catch {
    return '';
  }
};

// Like the edge key: an unresolved link leaves the review code off rather
// than stopping sign-in
const readReviewCode = () => {
  try {
    return Resource.AppReviewCode.value;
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

const app = createApp({
  allow: allowClient,
  codeTtl: CODE_TTL,
  dailySends: DAILY_SENDS,
  edgeKey: readEdgeKey(),
  findOrCreateUser,
  fixedCode: createReviewCode({
    address: REVIEW_ADDRESS,
    code: readReviewCode(),
    production: Resource.App.stage === 'production',
  }),
  formTargets: CLIENT_ORIGINS,
  google: GoogleOidcProvider({
    clientID: Resource.GoogleClientId.value,
    scopes: ['openid', 'email', 'profile'],
  }),
  issuer: ISSUER_ORIGIN,
  // A role changed in the database reaches the next refreshed token
  refresh: createRefreshProperties((userId) => findUser({ userId })),
  sendEmail: ({ html, recipient, subject, text }) =>
    sendEmail({ html, recipient, sender: 'auth', subject, text }),
  site: SITE_URL,
  ttl,
});

export const handler = handle(app);
