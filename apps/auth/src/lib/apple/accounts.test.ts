import { describe, expect, it } from 'vitest';

import { type AppleAccounts, resolveAppleUser } from './accounts';
import { AppleRefused } from './errors';

/**
 * The Users table as the auth service sees it: users by address (the
 * email-keyed sign-in every provider shares) and Apple's claims by `sub`
 */
function memoryAccounts() {
  const byEmail = new Map<string, { id: string; role: 'user' }>();
  const claims = new Map<string, string>();
  const ids = () => [...byEmail.values()].map(({ id }) => id);
  const accounts: AppleAccounts = {
    claim: async (sub, userId, replacing) => {
      const held = claims.get(sub);
      if (held !== undefined && held !== replacing) {
        return false;
      }
      claims.set(sub, userId);
      return true;
    },
    findClaim: async (sub) => claims.get(sub),
    findOrCreateUser: async ({ email }) => {
      const key = email.trim().toLowerCase();
      let user = byEmail.get(key);
      if (!user) {
        user = { id: `user-${byEmail.size + 1}`, role: 'user' };
        byEmail.set(key, user);
      }
      return user;
    },
    findUser: async (userId) =>
      ids().includes(userId) ? { id: userId, role: 'user' } : null,
  };
  return { accounts, byEmail, claims };
}

const REAL = {
  email: 'Ana@Example.com',
  emailVerified: true,
  sub: '001234.real',
};
const RELAY = {
  email: 'x7k2p9@privaterelay.appleid.com',
  emailVerified: true,
  sub: '005678.relay',
};

describe('resolveAppleUser', () => {
  it('links a real, verified address to the account that already has it', async () => {
    const { accounts, byEmail, claims } = memoryAccounts();
    const existing = await accounts.findOrCreateUser({
      country: null,
      email: 'ana@example.com',
    });

    const user = await resolveAppleUser(accounts, { identity: REAL });

    expect(user.id).toBe(existing.id);
    expect(byEmail.size).toBe(1);
    expect(claims.get(REAL.sub)).toBe(existing.id);
  });

  it('makes a “Hide my email” relay address its own account, claimed by Apple’s sub', async () => {
    const { accounts, byEmail, claims } = memoryAccounts();
    await accounts.findOrCreateUser({
      country: null,
      email: 'ana@example.com',
    });

    const user = await resolveAppleUser(accounts, { identity: RELAY });

    expect(byEmail.size).toBe(2);
    expect(byEmail.get(RELAY.email)?.id).toBe(user.id);
    expect(claims.get(RELAY.sub)).toBe(user.id);
  });

  it('returns the same Apple ID to its account, whatever address it shares later', async () => {
    const { accounts } = memoryAccounts();
    const first = await resolveAppleUser(accounts, { identity: RELAY });

    const again = await resolveAppleUser(accounts, {
      identity: { ...RELAY, email: 'other@privaterelay.appleid.com' },
    });
    const noEmail = await resolveAppleUser(accounts, {
      identity: { emailVerified: false, sub: RELAY.sub },
    });

    expect(again.id).toBe(first.id);
    expect(noEmail.id).toBe(first.id);
  });

  it('claims again for a user the old claim names no more (deleted)', async () => {
    const { accounts, claims } = memoryAccounts();
    claims.set(REAL.sub, 'gone');

    const user = await resolveAppleUser(accounts, { identity: REAL });

    expect(user.id).not.toBe('gone');
    expect(claims.get(REAL.sub)).toBe(user.id);
  });

  it('follows a parallel sign-in that claimed the Apple ID first', async () => {
    const { accounts, claims } = memoryAccounts();
    const winner = await accounts.findOrCreateUser({
      country: null,
      email: 'winner@example.com',
    });
    const racing: AppleAccounts = {
      ...accounts,
      claim: async (sub, userId, replacing) => {
        claims.set(sub, winner.id);
        return accounts.claim(sub, userId, replacing);
      },
    };

    const user = await resolveAppleUser(racing, { identity: REAL });

    expect(user.id).toBe(winner.id);
  });

  it.each([
    ['an unverified address', { ...REAL, emailVerified: false }],
    ['no address', { emailVerified: false, sub: REAL.sub }],
  ])(
    'refuses a new Apple ID with %s: an account needs an address',
    async (_, identity) => {
      const { accounts, byEmail } = memoryAccounts();

      await expect(resolveAppleUser(accounts, { identity })).rejects.toThrow(
        AppleRefused,
      );
      expect(byEmail.size).toBe(0);
    },
  );
});
