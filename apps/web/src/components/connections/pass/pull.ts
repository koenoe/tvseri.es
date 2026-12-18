import { letsGo } from './flight';
import type { Sheet } from './sheet';

/** A pull's least way */
const WAY = 150;
/** A finger moves this far before it means something */
const SLOP = 7;

/** The flight, as the finger has hold of it */
export type Grip = Readonly<{
  /** The page is where a pull down means the pass and not its scroll */
  atTop: () => boolean;
  /** The pass this far open, the others out of its way */
  drag: (sheet: Sheet, o: number) => void;
  /** While held nothing springs */
  hold: (held: boolean) => void;
  isMoving: () => boolean;
  /** Let go at this speed: it springs on, and ends open or shut */
  letGo: (sheet: Sheet, v: number, shuts: boolean) => void;
  /** Off the page, ready to be dragged */
  lift: (sheet: Sheet) => void;
  /** A touch that took nothing: what moved moves on */
  resume: () => void;
  /** The pass a finger means; null where none can be pulled */
  top: () => Sheet | null;
  /** From open to its place in the stack, in pixels */
  wayOf: (sheet: Sheet) => number;
}>;

type Pull = {
  claimed: boolean;
  readonly moving: boolean;
  path: ReadonlyArray<readonly [at: number, y: number]>;
  readonly sheet: Sheet;
  x: number;
  y: number;
  o: number;
};

/** The finger: a pull down at the top is the same movement backwards */
export function listenForPulls(
  section: HTMLElement,
  grip: Grip,
  signal: AbortSignal,
): void {
  let pull: Pull | null = null;

  const wayOf = (sheet: Sheet) => Math.max(WAY, grip.wayOf(sheet));

  const touched = (event: TouchEvent) => {
    const sheet = grip.top();
    const touch = event.touches[0];
    if (!sheet || !touch || event.touches.length > 1) {
      return;
    }
    if (event.target instanceof Element && event.target.closest('input')) {
      return;
    }
    const moving = grip.isMoving();
    grip.hold(moving);
    pull = {
      claimed: false,
      moving,
      o: sheet.o.x,
      path: [[event.timeStamp, touch.clientY]],
      sheet,
      x: touch.clientX,
      y: touch.clientY,
    };
  };

  const pulled = (event: TouchEvent) => {
    const touch = event.touches[0];
    if (!pull || !touch) {
      return;
    }
    const dy = touch.clientY - pull.y;
    if (!pull.claimed) {
      const dx = touch.clientX - pull.x;
      if (Math.hypot(dx, dy) < SLOP) {
        return;
      }
      const down = dy > Math.abs(dx) && grip.atTop();
      if (!pull.moving && !down) {
        pull = null;
        return;
      }
      pull.claimed = true;
      pull.y = touch.clientY;
      grip.hold(true);
      grip.lift(pull.sheet);
    }
    if (event.cancelable) {
      event.preventDefault();
    }
    pull.path = [
      ...pull.path.slice(-5),
      [event.timeStamp, touch.clientY] as const,
    ];
    const gone = (touch.clientY - pull.y) / wayOf(pull.sheet);
    grip.drag(pull.sheet, Math.min(1, Math.max(0, pull.o - gone)));
  };

  const released = (event: TouchEvent) => {
    const done = pull;
    pull = null;
    grip.hold(false);
    if (!done) {
      return;
    }
    if (!done.claimed) {
      if (done.moving) {
        grip.resume();
      }
      return;
    }
    const [from] = done.path;
    const to = done.path.at(-1);
    const still = !to || event.timeStamp - to[0] > 80;
    const v =
      still || !from || to[0] === from[0]
        ? 0
        : (-(to[1] - from[1]) / (to[0] - from[0])) * (1000 / wayOf(done.sheet));
    grip.letGo(done.sheet, v, letsGo(done.sheet.o.x, v));
  };

  section.addEventListener('touchstart', touched, { passive: true, signal });
  section.addEventListener('touchmove', pulled, { passive: false, signal });
  section.addEventListener('touchend', released, { signal });
  section.addEventListener('touchcancel', released, { signal });
}
