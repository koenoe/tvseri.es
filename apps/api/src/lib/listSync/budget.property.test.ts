import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import { createChangeBudget } from './budget';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

type Step = Readonly<{ kind: 'take' | 'refund'; user: string }>;

const step: fc.Arbitrary<Step> = fc.record({
  kind: fc.constantFrom('take', 'take', 'refund'),
  user: fc.constantFrom('a', 'b', 'c', 'd'),
});

describe('createChangeBudget (lists-6)', () => {
  it('under any takes and refunds, grants a change only below both caps, and a refund never goes below zero', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fc.assert(
      fc.property(
        fc.integer({ max: 12, min: 0 }),
        fc.integer({ max: 6, min: 0 }),
        // size 'max': fast-check otherwise stops near 10 steps, short of the caps
        fc.array(step, { maxLength: 60, size: 'max' }),
        (perRun, perUser, steps) => {
          const budget = createChangeBudget({ perRun, perUser });
          // What the caps allow, step by step: claims held per user
          const held = new Map<string, number>();
          const total = () => [...held.values()].reduce((a, b) => a + b, 0);
          for (const { kind, user } of steps) {
            const mine = held.get(user) ?? 0;
            if (kind === 'refund') {
              budget.refund(user);
              held.set(user, Math.max(0, mine - 1));
              continue;
            }
            const allowed = total() < perRun && mine < perUser;
            expect(budget.take(user)).toBe(allowed);
            if (allowed) {
              held.set(user, mine + 1);
            }
            expect(total()).toBeLessThanOrEqual(perRun);
            expect(held.get(user) ?? 0).toBeLessThanOrEqual(perUser);
          }
        },
      ),
    );
  });
});
