import type { User } from '@tvseri.es/schemas';

import {
  type AppleAccounts,
  type AppleIdentity,
  resolveAppleUser,
} from './accounts';
import { AppleRefused } from './errors';
import type { AppleCodeExchange } from './exchange';

export type AppleCompletion = (
  input: Readonly<{
    /** Apple's client for the code: the Services ID or the app's bundle id */
    clientId: string;
    code: string;
    country: string | null;
    identity: AppleIdentity;
    name?: string;
    redirectUri?: string;
  }>,
) => Promise<Pick<User, 'id' | 'role'>>;

/** Keeps the account's Apple refresh token, sealed, for its revocation on deletion */
export type KeepAppleToken = (
  input: Readonly<{
    clientId: string;
    refreshToken: string;
    sub: string;
    userId: string;
  }>,
) => Promise<void>;

/**
 * The end of every Apple sign-in, the website's and the app's: the code is
 * traded at Apple (single use, so a replayed sign-in fails here), the
 * account is found or made (`resolveAppleUser`), and Apple's refresh token
 * is kept so deleting the account can revoke it, as Apple requires.
 */
export function createAppleCompletion(
  deps: Readonly<{
    accounts: AppleAccounts;
    exchange: AppleCodeExchange;
    keepToken: KeepAppleToken;
  }>,
): AppleCompletion {
  return async ({ clientId, code, country, identity, name, redirectUri }) => {
    const grant = await deps.exchange({ clientId, code, redirectUri });
    if (grant.sub !== identity.sub) {
      throw new AppleRefused('The code belongs to another Apple Account');
    }
    const user = await resolveAppleUser(deps.accounts, {
      country,
      identity,
      name,
    });
    await deps.keepToken({
      clientId,
      refreshToken: grant.refreshToken,
      sub: identity.sub,
      userId: user.id,
    });
    return user;
  };
}
