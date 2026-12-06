import { createClient } from '@openauthjs/openauth/client';
import { ACCOUNT_GONE } from '@tvseri.es/constants';
import { subjects, type User } from '@tvseri.es/schemas';
import type { MiddlewareHandler } from 'hono';
import { every } from 'hono/combine';
import { HTTPException } from 'hono/http-exception';
import { Resource } from 'sst';
import { findUser, splitUserRecord, type UserRecord } from '@/lib/db/user';
import { keepLinkedServices } from '@/lib/db/user/linkedServices';
import { recheckWatchedStatusIfInactive } from '@/lib/watchedStatus';

import { enforcePrivateCache } from './cacheControl';

export type Auth = Readonly<{
  /** The client the token was issued to (`aud`): website, dashboard, ios */
  client: string;
  user: User;
}>;

/** What auth() leaves: `null` for an anonymous request */
export type Variables = Readonly<{
  auth: Auth | null;
  /**
   * Let in without the API key, on a dashboard route's Bearer token alone
   * (middleware/apiKey.ts): only the dashboard's own token may act there
   */
  dashboardOnly?: true;
}>;

/**
 * What the require* guards leave. A router whose every route sits behind one
 * (`app.use`, or a parent router's) declares it, so its handlers read
 * `auth.user` without a check.
 */
export type SignedInVariables = Readonly<{
  auth: Auth;
}>;

/** Typed so the routes after it narrow to a signed-in viewer. */
export type SignedInGuard = MiddlewareHandler<{ Variables: SignedInVariables }>;

/**
 * Set by routes/user/middleware.ts on /user/:id routes, before auth(); reused
 * when it's the authenticated user.
 */
type AuthMiddlewareVariables = Variables &
  Readonly<{
    user?: UserRecord;
  }>;

// Created on first request: no module reads a linked resource at import
let client: ReturnType<typeof createClient> | undefined;
const authClient = () => {
  client ??= createClient({ clientID: 'api', issuer: Resource.Auth.url });
  return client;
};

/**
 * Forces `private` caching: `Authorization` is deliberately not in the
 * CloudFront cache key (infra/api.ts), so this keeps user data out of the
 * shared cache. Routes may still opt into browser caching with cacheHeader's
 * private scope. Only for routes that need auth data.
 */
export const auth = (): MiddlewareHandler<{
  Variables: AuthMiddlewareVariables;
}> => {
  return async (c, next) => {
    const authHeader = c.req.header('Authorization') ?? '';
    const bearerToken = authHeader.split(' ')[1];

    let recheck: Promise<void> | undefined;

    if (bearerToken) {
      const verified = await authClient().verify(subjects, bearerToken);

      if (verified.err) {
        throw new HTTPException(401, {
          message: 'Unauthorized',
        });
      }

      const userId = verified.subject.properties.id;
      const loadedUser = c.get('user');
      const userRecord =
        loadedUser?.id === userId ? loadedUser : await findUser({ userId });

      // An account being deleted (or gone) is signed out everywhere. Its own
      // code tells the web "this user is gone" apart from an unverifiable
      // token, which may be an auth outage.
      if (!userRecord || userRecord.deletionRequestedAt) {
        throw new HTTPException(401, { message: ACCOUNT_GONE });
      }

      // Activity fields are internal: keep them out of `auth.user`, which
      // routes return as is (e.g. GET /me). Connected services the member
      // removed before they always counted are put back, once per member
      const { user, activity } = splitUserRecord(
        await keepLinkedServices(userRecord),
      );

      c.set('auth', {
        client: verified.aud,
        user,
      });

      // Started before next() so it doesn't delay the handler, and awaited
      // after it so a frozen Lambda can't drop it. Never rejects.
      recheck = recheckWatchedStatusIfInactive(user.id, activity);
    }

    c.header('Vary', 'Authorization');
    await next();
    enforcePrivateCache(c);
    await recheck;
  };
};

const checkAuth = (): MiddlewareHandler<{ Variables: Variables }> => {
  return async (c, next) => {
    const auth = c.get('auth');

    if (!auth) {
      throw new HTTPException(401, {
        message: 'Authentication required',
      });
    }

    await next();
  };
};

const checkAuthAdmin = (): MiddlewareHandler<{ Variables: Variables }> => {
  return async (c, next) => {
    const auth = c.get('auth');

    if (!auth) {
      throw new HTTPException(401, {
        message: 'Authentication required',
      });
    }
    // Signed in, but not an admin (or, on a route the dashboard reaches
    // without the API key, not through the dashboard): signing in again
    // won't help
    if (
      auth.user.role !== 'admin' ||
      (c.get('dashboardOnly') && auth.client !== 'dashboard')
    ) {
      throw new HTTPException(403, {
        message: 'Forbidden',
      });
    }

    await next();
  };
};

export const requireAuth = (): SignedInGuard => every(auth(), checkAuth());

export const requireAuthAdmin = (): SignedInGuard =>
  every(auth(), checkAuthAdmin());
