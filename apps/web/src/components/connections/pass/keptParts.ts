/**
 * What can be out of sight: each pass's page, the passes themselves, the page
 * around them, and what lies under the panel from 1280
 */
const PARTS =
  '[data-pass-page], [data-wallet-pass], [data-wallet-fades], [data-wallet-beside]';

export type KeptParts = Readonly<{
  /** Runs once this part takes focus; it's the next to be let go */
  whenFree: (part: HTMLElement, then: () => void) => void;
  /** They stay laid out from here on, unseen (`pass.css`), so putting the pass back lays nothing out */
  keep: () => void;
  /** Inert where covered, all at once */
  settle: () => void;
  /** The same, one part a frame */
  settleSoon: () => void;
}>;

/**
 * Keeps what an opened pass covers, out of Tab's and a reader's way. Inert
 * goes on and off one part a frame: each costs the style of all that is in
 * it, and together they cost a frame of the movement.
 */
export function keptParts(
  section: HTMLElement,
  isCovered: (part: HTMLElement) => boolean,
): KeptParts {
  let frame = 0;
  let first: Readonly<{ part: HTMLElement; then: () => void }> | null = null;
  const parts = () => Array.from(section.querySelectorAll<HTMLElement>(PARTS));
  const isOff = (part: HTMLElement) =>
    part.hasAttribute('inert') !== isCovered(part);
  const turn = (part: HTMLElement) => part.toggleAttribute('inert');
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  const step = () => {
    frame = 0;
    // Covered again before it was let go: focus went elsewhere
    if (first && isCovered(first.part)) {
      first = null;
    }
    const off = parts().filter(isOff);
    const next = off.find((part) => part === first?.part) ?? off[0];
    if (next) {
      turn(next);
    }
    if (first && !first.part.hasAttribute('inert')) {
      const { then } = first;
      first = null;
      then();
    }
    if (off.length > 1) {
      frame = requestAnimationFrame(step);
    }
  };
  return {
    keep: () => {
      for (const part of parts()) {
        part.setAttribute('data-kept', '');
      }
    },
    settle: () => {
      stop();
      parts().filter(isOff).forEach(turn);
    },
    settleSoon: () => {
      stop();
      frame = requestAnimationFrame(step);
    },
    whenFree: (part, then) => {
      if (part.hasAttribute('inert')) {
        first = { part, then };
      } else {
        first = null;
        then();
      }
    },
  };
}
