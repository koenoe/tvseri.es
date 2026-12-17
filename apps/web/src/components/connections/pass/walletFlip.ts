import { EASE_OUT_CSS } from '@/components/motion/ease';
import { MOVE_EASE_CSS, MOVE_MS } from '@/components/motion/springs';

/** Reduced motion: a pass that changed place fades in there (`passes-spec` §3) */
const FADE_IN = [{ opacity: 0 }, { opacity: 1 }];
const FADE_TIMING = { duration: 220, easing: EASE_OUT_CSS } as const;
const MOVE_TIMING = { duration: MOVE_MS, easing: MOVE_EASE_CSS } as const;

const moving = new WeakMap<Element, Animation>();

/**
 * The wallet reorders (`passes-spec` §3: "stack reorders", FLIP on `move`):
 * each pass (`data-wallet-pass`) whose place in the stack changed since the
 * last call slides from where it was drawn to its new place, translate only.
 * A pass caught mid-move starts from where it is on screen, so a press
 * during a reorder retargets it. `tops` keeps each pass's layout top
 * between calls; the first call only fills it.
 */
export function flipWallet(
  stack: HTMLElement,
  tops: Map<string, number>,
  reduced: boolean,
) {
  const stackTop = stack.getBoundingClientRect().top;
  const moves: Array<Readonly<{ el: HTMLElement; from: number }>> = [];
  const seen = new Set<string>();
  // Every read first, then every write: one layout for the lot
  for (const el of stack.querySelectorAll<HTMLElement>('[data-wallet-pass]')) {
    const id = el.dataset.walletPass ?? '';
    const top = el.offsetTop;
    const was = tops.get(id);
    seen.add(id);
    tops.set(id, top);
    if (was !== undefined && was !== top) {
      // A move still under way draws the pass off its layout by what's left
      const drawn = el.getBoundingClientRect().top - stackTop - top;
      moves.push({ el, from: was + drawn - top });
    }
  }
  for (const id of tops.keys()) {
    if (!seen.has(id)) {
      tops.delete(id);
    }
  }
  for (const { el, from } of moves) {
    moving.get(el)?.cancel();
    if (typeof el.animate !== 'function') {
      continue;
    }
    const animation = reduced
      ? el.animate(FADE_IN, FADE_TIMING)
      : el.animate(
          [{ transform: `translateY(${from}px)` }, { transform: 'none' }],
          MOVE_TIMING,
        );
    moving.set(el, animation);
  }
}
