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
  user: User;
}>;

/** What auth() leaves: `null` for an anonymous request */
export type Variables = Readonly<{
  auth: Auth | null;
}>;

/**
 * What requireAuth() (and the other require* guards) leave: a signed-in
 * viewer. A router whose every route sits behind one (`app.use`, or a parent
 * router's) declares it, so its handlers read `auth.user` without a check.
 */
export type SignedInVariables = Readonly<{
  auth: Auth;
}>;

/** A guard that lets only a signed-in viewer through, typed so routes after it narrow */
export type SignedInGuard = MiddlewareHandler<{ Variables: SignedInVariables }>;

/**
 * `user` is set by routes/user/middleware.ts on /user/:id routes, which run it
 * before auth(). When it's the authenticated user, it's reused.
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
 * Auth middleware - populates auth context if token is present.
 *
 * Every response that passes through this middleware is forced to
 * `private` caching. `Authorization` is deliberately NOT part of the
 * CloudFront cache key (infra/api.ts), so this is what keeps user data out of
 * the shared cache.
 * Routes may still opt into browser caching with
 * `cacheHeader(profile, { scope: 'private' })`.
 *
 * Only use on routes that need auth data.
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
      // Don't fetch the same user twice when /user/:id already loaded it
      const loadedUser = c.get('user');
      const userRecord =
        loadedUser?.id === userId ? loadedUser : await findUser({ userId });

      // A user whose account is being deleted (or is gone) is signed out
      // everywhere. Its own code tells the web "this user is gone" apart from
      // a token that couldn't be verified (which may be an auth outage).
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
    // Signed in, but not an admin: signing in again won't help
    if (auth.user.role !== 'admin') {
      throw new HTTPException(403, {
        message: 'Forbidden',
      });
    }

    await next();
  };
};

/**
 * Requires authentication. Automatically runs auth() first.
 */
export const requireAuth = (): SignedInGuard => every(auth(), checkAuth());

/**
 * Requires admin role. Automatically runs auth() first.
 */
export const requireAuthAdmin = (): SignedInGuard =>
  every(auth(), checkAuthAdmin());
