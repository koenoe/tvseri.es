import type { User } from '@tvseri.es/schemas';

import { AppleRefused } from './errors';

type SignedIn = Pick<User, 'id' | 'role'>;

/** Who an Apple identity token names, its claims read (`identity.ts`) */
export type AppleIdentity = Readonly<{
  /** Apple's stable id for this person and our team */
  sub: string;
  /** The address they shared: their own, or a “Hide my email” relay */
  email?: string;
  emailVerified: boolean;
}>;

/** The Users table as the Apple sign-in reads and writes it (`db/apple.ts`) */
export type AppleAccounts = Readonly<{
  /** The user an Apple ID's claim names, if any */
  findClaim: (sub: string) => Promise<string | undefined>;
  findUser: (userId: string) => Promise<SignedIn | null>;
  /** The email-keyed sign-in every provider shares (`index.ts`) */
  findOrCreateUser: (
    input: Readonly<{ country: string | null; email: string; name?: string }>,
  ) => Promise<SignedIn>;
  /**
   * Claims the Apple ID for the user, unless it is claimed already (for
   * anyone but `replacing`): false when another sign-in got there first
   */
  claim: (sub: string, userId: string, replacing?: string) => Promise<boolean>;
}>;

/**
 * The account an Apple sign-in opens. Apple's `sub` decides first: an Apple
 * ID that signed in before returns to its account, whatever address it
 * shares now. A new one goes by its verified address, like every other
 * provider: a real address links to the account that has it, and a “Hide my
 * email” relay (unique to this person and our team) makes an account of its
 * own. Either way the Apple ID is then claimed for that account.
 */
export async function resolveAppleUser(
  accounts: AppleAccounts,
  input: Readonly<{
    country?: string | null;
    identity: AppleIdentity;
    name?: string;
  }>,
): Promise<SignedIn> {
  const { identity } = input;
  const claimed = await accounts.findClaim(identity.sub);
  const owner = claimed ? await accounts.findUser(claimed) : null;
  if (owner) {
    return owner;
  }

  if (!identity.emailVerified || !identity.email) {
    throw new AppleRefused(
      'Your Apple Account didn’t share a verified email address',
    );
  }
  const user = await accounts.findOrCreateUser({
    country: input.country ?? null,
    email: identity.email,
    name: input.name,
  });
  if (await accounts.claim(identity.sub, user.id, claimed)) {
    return user;
  }

  // A parallel sign-in with the same Apple ID claimed it first: its account
  const winner = await accounts.findClaim(identity.sub);
  const won = winner ? await accounts.findUser(winner) : null;
  if (!won) {
    throw new Error('Apple claim lost to a missing user');
  }
  return won;
}
