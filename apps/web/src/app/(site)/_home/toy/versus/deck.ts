import type { Side } from '@/lib/home/versusRows';

/** A tap: chooses that side, switches to it, or clears it when it was chosen */
export function nextChoice(current: Side | null, tapped: Side): Side | null {
  return current === tapped ? null : tapped;
}
