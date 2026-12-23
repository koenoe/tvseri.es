/** What to binge's slider in numbers: `z` is the wall in view, 0 the shortest */

/** A flick carries the wall on by this much of its speed (walls a second)… */
const CARRY = 0.18;
/** …at most this far: never past the wall next door */
const MOST_CARRY = 0.45;
/** Past an end the wall gives this share of the drag */
const GIVE = 0.3;

const clamp = (least: number, value: number, most: number) =>
  Math.min(most, Math.max(least, value));

export const nearestWall = (z: number, last: number) =>
  clamp(0, Math.round(z), last);

/** The wall a drag comes to rest on */
export const restingWall = (z: number, speed: number, last: number) =>
  nearestWall(z + clamp(-MOST_CARRY, speed * CARRY, MOST_CARRY), last);

/** Where a drag to `z` draws: held back past the ends */
export const withGive = (z: number, last: number) => {
  const inside = clamp(0, z, last);
  return inside + (z - inside) * GIVE;
};

/** The wall a key moves to; null for a key that isn't the slider's */
export function wallForKey(
  key: string,
  level: number,
  last: number,
): number | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return Math.min(last, level + 1);
    case 'ArrowLeft':
    case 'ArrowDown':
      return Math.max(0, level - 1);
    case 'Home':
      return 0;
    case 'End':
      return last;
    default:
      return null;
  }
}
