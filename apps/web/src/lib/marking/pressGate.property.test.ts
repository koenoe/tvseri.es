import fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';

import { type PressInfo, pressMark, resetPressGate } from './pressGate';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

afterEach(() => resetPressGate());

type Step =
  | Readonly<{
      kind: 'press';
      key: string;
      info: PressInfo | null;
      /** The run returns the write's promise, or nothing (no write) */
      writes: boolean;
    }>
  | Readonly<{ kind: 'settle'; pick: number }>;

/**
 * A spot on a small grid, so presses land exactly 12 px apart (the same
 * spot) and 13 px apart (another one) often, as well as anywhere
 */
const coordinate = fc.oneof(
  { arbitrary: fc.constantFrom(0, 12, 13), weight: 4 },
  { arbitrary: fc.integer({ max: 60, min: 0 }), weight: 1 },
);

const info: fc.Arbitrary<PressInfo | null> = fc.option(
  fc.record({
    clientX: coordinate,
    clientY: coordinate,
    detail: fc.integer({ max: 3, min: 0 }),
  }),
  { nil: null },
);

const step: fc.Arbitrary<Step> = fc.oneof(
  {
    arbitrary: fc.record({
      info,
      key: fc.constantFrom('7:next', '7:S01E02', '7:all', '8:next'),
      kind: fc.constant('press' as const),
      writes: fc.boolean(),
    }),
    weight: 3,
  },
  fc.record({ kind: fc.constant('settle' as const), pick: fc.nat() }),
);

type Pending = Readonly<{
  key: string;
  pointer: boolean;
  x: number;
  y: number;
  settle: () => void;
}>;

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('pressMark (marking-31)', () => {
  it('one press per write: no multi-click, one per key, none at a pending press’s spot, re-armed when it settles', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(step, { maxLength: 20 }), async (steps) => {
        resetPressGate();
        const pending: Pending[] = [];
        for (const each of steps) {
          if (each.kind === 'settle') {
            const done = pending.splice(
              each.pick % Math.max(1, pending.length),
              1,
            )[0];
            done?.settle();
            await flush();
            continue;
          }
          const { info: press, key } = each;
          const pointer = press !== null && press.detail === 1;
          const refused =
            (press !== null && press.detail > 1) ||
            pending.some(
              (other) =>
                other.key === key ||
                (pointer &&
                  other.pointer &&
                  Math.hypot(
                    other.x - press!.clientX,
                    other.y - press!.clientY,
                  ) <= 12),
            );
          let ran = false;
          let settle = () => {};
          const result = pressMark(key, press, () => {
            ran = true;
            if (!each.writes) {
              return undefined;
            }
            return new Promise<void>((resolve) => {
              settle = resolve;
            });
          });
          expect(result).toBe(!refused);
          expect(ran).toBe(!refused);
          if (!refused && each.writes) {
            pending.push({
              key,
              pointer,
              settle,
              x: press?.clientX ?? 0,
              y: press?.clientY ?? 0,
            });
          }
        }
      }),
    );
  });

  it('a failed write re-arms the control too', async () => {
    let fail = (_error: Error) => {};
    expect(
      pressMark(
        '7:next',
        null,
        () =>
          new Promise((_, reject) => {
            fail = reject;
          }),
      ),
    ).toBe(true);
    expect(pressMark('7:next', null, () => undefined)).toBe(false);
    fail(new Error('refused'));
    await flush();
    expect(pressMark('7:next', null, () => undefined)).toBe(true);
  });
});
