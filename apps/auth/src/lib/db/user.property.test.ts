import {
  GetItemCommand,
  QueryCommand,
  TransactWriteItemsCommand,
} from '@aws-sdk/client-dynamodb';
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

const send = vi.hoisted(() => vi.fn());
vi.mock('./client', () => ({ default: { send } }));

const { createUser } = await import('./user');

const SEED = { seed: 20261130 };

/** An empty table: no user, no handle taken, every claim free */
send.mockImplementation(async (command: unknown) => {
  if (command instanceof QueryCommand) {
    return { Items: [] };
  }
  if (
    command instanceof GetItemCommand ||
    command instanceof TransactWriteItemsCommand
  ) {
    return {};
  }
  throw new Error('unexpected command');
});

/** A deterministic Math.random from a seed */
const randomFrom = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 2 ** 32;
  };
};

const inputArb = fc.record(
  {
    country: fc.option(fc.constantFrom('GB', 'NL', 'US'), { nil: null }),
    email: fc.emailAddress(),
    name: fc.string(),
  },
  { requiredKeys: ['email'] },
);

describe('createUser: properties (auth-34)', () => {
  it('generates the public handle from chance alone, never from the email or the name', async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer(), inputArb, inputArb, async (seed, a, b) => {
        vi.spyOn(Math, 'random').mockImplementation(randomFrom(seed));
        const first = await createUser(a);
        vi.spyOn(Math, 'random').mockImplementation(randomFrom(seed));
        const second = await createUser(b);

        expect(first.username).toBe(second.username);
        expect(first.username).toMatch(/^[a-z]+-[a-z]+-\d{1,3}$/);
        vi.restoreAllMocks();
      }),
      { ...SEED, numRuns: 100 },
    );
  });
});
