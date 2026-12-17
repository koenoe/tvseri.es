import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { springEase } from './springEase';
import { HERO_SPRING, MOVE_EASE_CSS, MOVE_MS, MOVE_SPRING } from './springs';

describe('springs (iOS response and damping, as the passes spec gives them)', () => {
  it('move is 0.30, 1.0: stiffness (2π/0.3)², critically damped', () => {
    expect(MOVE_SPRING.type).toBe('spring');
    expect(MOVE_SPRING.mass).toBe(1);
    expect(MOVE_SPRING.stiffness).toBeCloseTo(438.65, 1);
    expect(MOVE_SPRING.damping).toBeCloseTo(2 * Math.sqrt(438.65), 1);
  });

  it('hero is 0.44, 0.9: under-damped by its fraction', () => {
    const stiffness = ((2 * Math.PI) / 0.44) ** 2;
    expect(HERO_SPRING.stiffness).toBeCloseTo(stiffness, 2);
    expect(HERO_SPRING.damping).toBeCloseTo(0.9 * 2 * Math.sqrt(stiffness), 2);
  });

  it('draws a spring as a CSS curve that starts at 0 and lands on 1', () => {
    const points = springEase(0.3, 1, MOVE_MS)
      .replace(/^linear\(|\)$/g, '')
      .split(', ')
      .map(Number);
    expect(points).toHaveLength(17);
    expect(points[0]).toBe(0);
    expect(points[1]).toBe(0.085);
    expect(points.at(-1)).toBe(1);
    // A critically damped spring never overshoots
    expect(points.every((p, i) => i === 0 || p >= (points[i - 1] ?? 0))).toBe(
      true,
    );
  });

  it('writes move out as the spring draws it', () => {
    expect(MOVE_EASE_CSS).toBe(springEase(0.3, 1, MOVE_MS));
  });

  it('is the same curve as the passes’ CSS token (`--ease-move`)', () => {
    const css = readFileSync(
      join(__dirname, '../connections/pass/pass.css'),
      'utf8',
    );
    const token = /--ease-move:\s*(linear\([^)]*\))/.exec(css)?.[1];
    expect(
      token?.replace(/\s+/g, ' ').replace('( ', '(').replace(' )', ')'),
    ).toBe(MOVE_EASE_CSS);
  });
});
