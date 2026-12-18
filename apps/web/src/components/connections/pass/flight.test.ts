import { describe, expect, it } from 'vitest';

import {
  actionAt,
  atRest,
  barAt,
  blockAt,
  dropAt,
  letsGo,
  springAt,
  stepped,
  textAt,
  uncutAt,
} from './flight';

const FRAME = 1 / 60;

const run = (
  from: ReturnType<typeof springAt>,
  seconds: number,
  dt = FRAME,
) => {
  let spring = from;
  for (let frames = Math.round(seconds / dt); frames > 0; frames -= 1) {
    spring = stepped(spring, dt);
  }
  return spring;
};

describe('the spring', () => {
  it('opens without passing its end, and stops there', () => {
    let spring = springAt(0, 1);
    for (let frame = 0; frame < 120; frame += 1) {
      const next = stepped(spring, FRAME);
      expect(next.x).toBeGreaterThanOrEqual(spring.x);
      expect(next.x).toBeLessThanOrEqual(1);
      spring = next;
    }
    expect(atRest(spring)).toBe(true);
    expect(spring.x).toBe(1);
  });

  it('is at the same place at 60 and at 120 Hz', () => {
    const at60 = run(springAt(0, 1), 0.2);
    const at120 = run(springAt(0, 1), 0.2, FRAME / 2);
    expect(at120.x).toBeCloseTo(at60.x, 6);
  });

  it('turned round half way, keeps its place and its speed', () => {
    const half = run(springAt(0, 1), 0.1);
    const turned = { ...half, to: 0 };
    const next = stepped(turned, FRAME);
    // It goes on the way it was moving before it comes back: no jump
    expect(Math.abs(next.x - half.x)).toBeLessThan(0.12);
    expect(run(turned, 2)).toEqual(springAt(0));
  });
});

describe('what follows from it', () => {
  it('is the stack at 0 and the opened page at 1, to the pixel', () => {
    expect([dropAt, uncutAt, barAt].map((at) => at(0))).toEqual([0, 0, 0]);
    expect([dropAt, uncutAt, barAt].map((at) => at(1))).toEqual([1, 1, 1]);
    expect([textAt(0), actionAt(0)]).toEqual([1, 1]);
    expect([textAt(1), actionAt(1)]).toEqual([0, 0]);
    for (const index of [0, 1, 2, 3, 4, 9]) {
      expect(blockAt(0, index)).toBe(0);
      expect(blockAt(1, index)).toBe(1);
    }
  });

  it('keeps the approved times', () => {
    expect(dropAt(0.85)).toBeCloseTo(1, 1);
    expect(textAt(0.42)).toBe(0);
    expect(actionAt(0.34)).toBe(0);
    expect(blockAt(0.35, 0)).toBe(0);
    expect(blockAt(0.73, 0)).toBeCloseTo(1);
    expect(blockAt(0.41, 1)).toBe(0);
  });
});

describe('letting go', () => {
  it('closes past 0.38 of the way, where the finger was heading', () => {
    expect(letsGo(0.63, 0)).toBe(false);
    expect(letsGo(0.61, 0)).toBe(true);
    // A flick down from near the top, and one back up from far down
    expect(letsGo(0.9, -2)).toBe(true);
    expect(letsGo(0.4, 2)).toBe(false);
  });
});
