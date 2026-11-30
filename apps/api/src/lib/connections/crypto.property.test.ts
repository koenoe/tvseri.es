import { randomBytes } from 'node:crypto';
import { KMSClient } from '@aws-sdk/client-kms';
import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeKms } from '../../../test/fakeKms';
import { decryptSecret, encryptSecret, openSecret } from './crypto';

fc.configureGlobal({ numRuns: 60, seed: 20261130 });

beforeEach(() => {
  fakeKms();
});

const ownerArb = fc.record({
  service: fc.constantFrom('netflix', 'prime', 'bbc', 'hbomax'),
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

  it('binds the owner in both layers: KMS’s context, and the cipher’s own data under a KMS that ignored it', async () => {
    await fc.assert(
      fc.asyncProperty(
        ownerArb,
        ownerArb,
        fc.string({ maxLength: 50 }),
        async (owner, other, plaintext) => {
          fc.pre(
            owner.userId !== other.userId || owner.service !== other.service,
          );
          const contexts = fakeKms();
          await encryptSecret(owner.userId, owner.service, plaintext);
          expect(contexts.at(-1)?.context).toEqual(owner);
          // A KMS that unwraps any key under any context: only the cipher's
          // additional data still tells the owners apart
          const keys = new Map<string, Buffer>();
          vi.spyOn(KMSClient.prototype, 'send').mockImplementation((async (
            command: Readonly<{
              constructor: { name: string };
              input: { CiphertextBlob?: Uint8Array };
            }>,
          ) => {
            if (command.constructor.name === 'GenerateDataKeyCommand') {
              const key = randomBytes(32);
              const blob = randomBytes(16);
              keys.set(blob.toString('hex'), key);
              return {
                CiphertextBlob: Buffer.from(blob),
                Plaintext: Buffer.from(key),
              };
            }
            const key = keys.get(
              Buffer.from(command.input.CiphertextBlob ?? []).toString('hex'),
            );
            return { Plaintext: key && Buffer.from(key) };
          }) as never);
          const lenient = await encryptSecret(
            owner.userId,
            owner.service,
            plaintext,
          );
          expect(
            await decryptSecret(owner.userId, owner.service, lenient),
          ).toBe(plaintext);
          await expect(
            decryptSecret(other.userId, other.service, lenient),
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
