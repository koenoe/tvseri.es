import fc from 'fast-check';
import { beforeEach, describe, expect, it } from 'vitest';

import { fakeKms } from '../../../test/fakeKms';
import { decryptSecret, encryptSecret, openSecret } from './crypto';

fc.configureGlobal({ numRuns: 60, seed: 20261130 });

beforeEach(() => {
  fakeKms();
});

const ownerArb = fc.record({
  service: fc.constantFrom('netflix', 'prime', 'bbc'),
  userId: fc.string({ maxLength: 12, minLength: 1 }),
});

describe('a stored secret (property)', () => {
  it('opens to what was sealed, and so does every renewal sealed under the run’s key, each with its own IV', async () => {
    await fc.assert(
      fc.asyncProperty(
        ownerArb,
        fc.string({ maxLength: 300 }),
        fc.array(fc.string({ maxLength: 100 }), { maxLength: 3 }),
        async ({ service, userId }, first, renewals) => {
          const sealed = await encryptSecret(userId, service, first);
          const opened = await openSecret(userId, service, sealed);
          expect(opened.plaintext).toBe(first);
          const resealed = renewals.map((next) => opened.reseal(next));
          const ivs = resealed.map((secret) => secret.split('.')[2]);
          expect(new Set(ivs).size).toBe(ivs.length);
          opened.close();
          for (const [at, secret] of resealed.entries()) {
            expect(await decryptSecret(userId, service, secret)).toBe(
              renewals[at],
            );
          }
        },
      ),
    );
  });

  it('never opens as anyone else’s', async () => {
    await fc.assert(
      fc.asyncProperty(
        ownerArb,
        ownerArb,
        fc.string({ maxLength: 50 }),
        async (owner, other, plaintext) => {
          fc.pre(
            owner.userId !== other.userId || owner.service !== other.service,
          );
          const sealed = await encryptSecret(
            owner.userId,
            owner.service,
            plaintext,
          );
          await expect(
            decryptSecret(other.userId, other.service, sealed),
          ).rejects.toThrow();
        },
      ),
    );
  });

  it('wipes the data key on close: a renewal sealed after it opens to nothing', async () => {
    await fc.assert(
      fc.asyncProperty(
        ownerArb,
        fc.string({ maxLength: 40 }),
        async (owner, text) => {
          const sealed = await encryptSecret(owner.userId, owner.service, 'x');
          const opened = await openSecret(owner.userId, owner.service, sealed);
          opened.close();
          await expect(
            decryptSecret(owner.userId, owner.service, opened.reseal(text)),
          ).rejects.toThrow();
        },
      ),
    );
  });
});
