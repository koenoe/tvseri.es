import type { CSSProperties } from 'react';

/**
 * The Stats lane's box (`STATS_LANE`: 18px padding, a 24px head, 10px between
 * its children; a block that says `max-md:p-4` pads 16 on a phone). A
 * placeholder's height is this box around its block's own parts, so no total
 * is summed by hand.
 */
const PAD = 18;
const PAD_PHONE = 16;
const HEAD = 24;
const GAP = 10;

export const laneHeight = (parts: ReadonlyArray<number>, pad = PAD) =>
  2 * pad + HEAD + parts.reduce((sum, part) => sum + GAP + part, 0);

export const lanePhoneHeight = (parts: ReadonlyArray<number>) =>
  laneHeight(parts, PAD_PHONE);

/** The ghost's `style`: its height at both widths (`LANE_GHOST_HEIGHT`) */
export function ghostHeight(desktop: number, phone: number): CSSProperties {
  const vars: Readonly<Record<`--${string}`, string>> = {
    '--lane-h': `${desktop}px`,
    '--lane-h-sm': `${phone}px`,
  };
  return vars as CSSProperties;
}

/** Reads `ghostHeight` */
export const LANE_GHOST_HEIGHT = 'h-(--lane-h) max-md:h-(--lane-h-sm)';
