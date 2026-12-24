import { resetHeader } from '@/components/header/resetHeader';
import { EASE_OUT_CSS } from '@/components/motion/ease';
import type { AppBrand } from '@/lib/connections/services';
import whenIdle from '@/lib/lazy/whenIdle';
import { REDUCED_MOTION, WIDE_LG, WIDE_XL } from '@/lib/media/breakpoints';
import { matchesNow } from '@/lib/media/useMediaQuery';

import { BAR, drawNarrow, drawWide } from './drawFlight';
import { atRest, springAt, stepped } from './flight';
import { keptParts } from './keptParts';
import { setColumn, setPanel } from './panelHeight';
import { listenForPulls } from './pull';
import { scrollToY } from './scroll';
import {
  all,
  find,
  HEAD,
  measure,
  partsOf,
  type Sheet,
  type Survey,
  sheetOf,
  show,
  surveyed,
  wayOf,
} from './sheet';

/**
 * Moves the passes (`flight.ts` has the numbers) by writing transform and
 * opacity straight to the elements, outside React: a frame renders nothing.
 * At rest nothing is written: the stack and the opened page are plain CSS
 * (`pass.css`, by `data-wallet` and `data-on`), so a link to an open pass
 * paints it without a script, and a resize needs none.
 *
 * Under 1280 the page has one scroll: while a pass moves, the stack's layout
 * is there with the opened page laid over it, both where the viewer sees
 * them; landed, only the opened one is. From 1280 the list never moves: the
 * pass flies out of its row into a panel beside it, drawn there once more.
 */

/** Above the section on a phone: the bar sits right under the site's header */
const LIFT = 20;
/** The panel's air over it, from 1280 (`pass.css`) */
const PANEL_TOP = 32;

const FADE_IN = { duration: 220, easing: EASE_OUT_CSS } as const;
const FADE_OUT = { duration: 160, easing: EASE_OUT_CSS } as const;

export type PassFlight = Readonly<{
  /** A pass streamed in: under one that is open, it is out of reach like the rest */
  cover: () => void;
  /** The window's size changed */
  fit: () => void;
  /** Opens a pass, or (null) puts the open one back */
  go: (id: AppBrand | null, how?: Readonly<{ instant?: boolean }>) => void;
  /**
   * The same from the press itself, before React changes anything: the page
   * is read as it lies and not laid out again for it. One whose page isn't
   * drawn yet waits for `go`.
   */
  start: (id: AppBrand | null) => void;
  stop: () => void;
  /** Runs once this pass's page takes focus */
  whenFree: (id: AppBrand, then: () => void) => void;
}>;

export function createPassFlight(
  root: HTMLElement,
  ask: Readonly<{
    /** Nothing moves any more, and the browser has time for what's left */
    landed: () => void;
    /** A pull let go: the page's own way to open and close */
    open: (id: AppBrand) => void;
    shut: () => void;
  }>,
): PassFlight {
  const section = root.closest<HTMLElement>('[data-connected-apps]') ?? root;
  let sheets: ReadonlyArray<Sheet> = [];
  /** The one that opens, or is open */
  let target: Sheet | null = null;
  let wide = matchesNow(WIDE_XL);
  /** The window it was last fitted to */
  let fitted = { height: window.innerHeight, width: window.innerWidth };
  let frame = 0;
  let before = 0;
  /** Where the page was scrolled before a pass opened; null from a link */
  let stackScroll: number | null = null;
  /** Where the flight's scroll stands, and where the opened page's will */
  let here = 0;
  let there = 0;
  /** The opened pass's top and the bottom edge, from the stack's top */
  let openY = 0;
  let barY = 0;
  let edge = 0;
  let written = new Set<HTMLElement>();
  let beside: ReadonlyArray<HTMLElement> = [];
  let fades: ReadonlyArray<HTMLElement> = [];
  let follows: ReadonlyArray<HTMLElement> = [];
  let places: ReadonlyArray<HTMLElement> = [];
  /** What is owed once the browser has time after a landing */
  let owed: (() => void) | null = null;
  /** The page is going (a link from it): it lands without touching the scroll, which is the next page's */
  let leaving = false;
  /** What the column is held at (`holdColumn`) */
  let columnRoom = 0;
  /** A finger has it: nothing springs */
  let held = false;

  const state = () => root.dataset.wallet;
  const enter = (next: 'moving' | 'open' | 'stack') => {
    root.dataset.wallet = next;
  };
  /** What the pass lies over, or left behind: out of Tab's and a reader's way */
  const isCovered = (part: HTMLElement) => {
    if (part.dataset.passPage !== undefined) {
      return part.dataset.passPage !== target?.id;
    }
    switch (state()) {
      case 'open':
        return wide
          ? part.hasAttribute('data-wallet-beside')
          : !part.hasAttribute('data-on');
      case 'moving':
        return !wide && part.hasAttribute('data-wallet-fades');
      default:
        return false;
    }
  };
  const kept = keptParts(section, isCovered);
  /** In the browser's own time, unless it moves again first */
  const soon = (task: () => void) => {
    owed?.();
    owed = whenIdle(task, { fallbackDelay: 60, timeout: 400 });
  };
  let covering: (() => void) | null = null;
  /** What lies under the pass a link opened, in the browser's own time: it lays the whole stack out */
  const cover = () => {
    covering?.();
    covering = whenIdle(
      () => {
        if (state() === 'open') {
          kept.keep();
          kept.settleSoon();
        }
      },
      { fallbackDelay: 60, timeout: 400 },
    );
  };
  /** The one a Back or a finger means */
  const top = () => target ?? sheets.at(-1) ?? null;

  /** Back to plain CSS: the layout at rest is the flight's last frame */
  const clean = () => {
    for (const element of written) {
      element.style.transform = '';
      element.style.opacity = '';
      element.style.borderRadius = '';
      element.style.clipPath = '';
      element.style.zIndex = '';
      element.style.visibility = '';
    }
    written = new Set();
    section.style.minHeight = '';
  };

  const gather = () => {
    beside = all(section, '[data-wallet-beside]');
    places = all(root, '[data-wallet-pass]');
    fades = all(section, '[data-wallet-fades]');
    follows = all(section, '[data-wallet-follows]');
  };

  /** The stack read, then the header out of the way: the site's pill would lie over the opened page's bar */
  const prepare = (id: AppBrand) => {
    const found = surveyed(root, section, id);
    if (found && !matchesNow(WIDE_XL)) {
      resetHeader();
    }
    return found;
  };

  const pathOf = (sheet: Sheet) => {
    sheet.parts.page?.style.setProperty('--pass-h', `${sheet.height}px`);
    const {
      action,
      bar,
      blocks,
      calm,
      copy,
      cue,
      ground,
      halo,
      inner,
      page,
      panel,
      place,
    } = sheet.parts;
    for (const part of [
      action,
      bar,
      calm,
      copy,
      copy?.firstElementChild,
      cue,
      ground,
      halo,
      inner,
      page,
      panel,
      place,
      ...blocks,
    ]) {
      if (part instanceof HTMLElement) {
        written.add(part);
      }
    }
  };

  /** From 1280 the column stays as high as the stack made it: the last pass
      closing to its head would take the panel, and the page's scroll, along */
  const holdColumn = (height: number | null) => {
    find(section, '[data-wallet-column]')?.style.setProperty(
      '--column-h',
      height === null ? '' : `${height}px`,
    );
    columnRoom = height ?? 0;
  };
  /** What of it is in sight: a shorter panel next would scroll the page up */
  const columnInSight = () => {
    const box = find(section, '[data-wallet-column]')?.getBoundingClientRect();
    return box ? Math.min(box.height, window.innerHeight - box.top) : 0;
  };

  /** Each panel's height and where in the column it starts, and the column's
      room for them */
  const heights = new Map<HTMLElement, number>();
  const starts = new Map<AppBrand, number>();
  const fitPanels = () => {
    let room = 0;
    for (const { id, parts } of sheets) {
      const at = starts.get(id) ?? 0;
      const height = (parts.inner && heights.get(parts.inner)) ?? 0;
      setPanel(parts.page, { at, height });
      room = Math.max(room, at + height);
    }
    setColumn(find(section, '[data-wallet-column]'), room);
  };
  const sizes =
    'ResizeObserver' in window
      ? new ResizeObserver((entries) => {
          for (const { target: inner } of entries) {
            if (inner instanceof HTMLElement) {
              heights.set(inner, inner.offsetHeight);
            }
          }
          fitPanels();
        })
      : null;
  const watch = ({ parts: { inner } }: Sheet) => {
    if (inner) {
      sizes?.observe(inner);
    }
  };

  /** From 1280, how far down the column the window's top is: a panel opened
      from a page scrolled down starts there, so its pass is in sight */
  const windowAt = () => {
    const column = find(section, '[data-wallet-column]');
    return column
      ? Math.max(0, PANEL_TOP - column.getBoundingClientRect().top)
      : 0;
  };

  /** The footer stays under the edge, however short the page over it */
  const keepRoom = (
    top = section.getBoundingClientRect().top,
    foot = window.innerHeight,
  ) => {
    section.style.minHeight = `${foot - top}px`;
  };

  /**
   * The stack's layout with the opened page over it, where both are seen:
   * from the stack, the page is laid where it will be once scrolled there;
   * from an opened page, the stack is scrolled back and the page stays put
   */
  const lift = (from: Survey | null = null) => {
    owed?.();
    if (state() === 'moving') {
      sheets.forEach(measure);
      return;
    }
    const sheet = top();
    const opened = state() === 'open' && sheet !== null;
    if (opened) {
      // A refresh may have drawn its parts anew
      sheet.parts = partsOf(root, sheet.id) ?? sheet.parts;
    }
    const passTop = opened
      ? sheet.parts.pass.getBoundingClientRect().top
      : null;
    const barTop = opened
      ? (sheet.parts.bar?.getBoundingClientRect().top ?? null)
      : null;
    const seen = opened && wide ? columnInSight() : 0;
    gather();
    for (const element of [...beside, ...places, ...fades, ...follows]) {
      written.add(element);
    }
    enter('moving');
    if (wide) {
      if (from) {
        // Brought in takes no room under the panel (`pass.css`): the page
        // still reaches the window's foot, or it would scroll up by itself
        holdColumn(Math.max(from.column, from.windowHeight - from.columnTop));
      } else if (seen > columnRoom) {
        holdColumn(seen);
      }
      sheets.forEach(measure);
      return;
    }
    if (passTop !== null && sheet) {
      scrollToY(stackScroll ?? scrollFor(sheet));
      here = window.scrollY;
      const rootTop = root.getBoundingClientRect().top;
      const sectionTop = section.getBoundingClientRect().top;
      const foot = window.innerHeight;
      sheets.forEach(measure);
      // It reads the scroll: before the next write, or that lays out again
      resetHeader();
      keepRoom(sectionTop, foot);
      openY = passTop - rootTop;
      barY = barTop === null ? 0 : barTop - (passTop - BAR);
      edge = foot - rootTop;
      return;
    }
    if (!from) {
      return;
    }
    const { rootTop, scroll, sectionTop, windowHeight } = from;
    here = scroll;
    stackScroll = here;
    const large = matchesNow(WIDE_LG);
    const pageTop = sectionTop + here - (large ? 0 : LIFT);
    there = Math.min(here, Math.max(0, pageTop - (large ? 24 : 8)));
    keepRoom(sectionTop, windowHeight);
    openY = pageTop - there + BAR - rootTop;
    barY = 0;
    edge = windowHeight - rootTop;
  };

  /** From a link: the stack's scroll that has the pass's place in view */
  const scrollFor = ({ parts }: Sheet) => {
    const bottom =
      root.getBoundingClientRect().top +
      window.scrollY +
      places.indexOf(parts.place) * HEAD +
      HEAD * 2;
    return Math.max(0, bottom - window.innerHeight);
  };

  const land = () => {
    const open = target !== null;
    for (const sheet of sheets) {
      if (sheet !== target) {
        show(sheet, false);
      }
    }
    sheets = target ? [target] : [];
    fitPanels();
    const scrolled = window.scrollY - here;
    clean();
    if (open) {
      kept.keep();
    }
    enter(open ? 'open' : 'stack');
    if (!open) {
      holdColumn(null);
    }
    if (leaving) {
      kept.settle();
      return;
    }
    kept.settleSoon();
    soon(ask.landed);
    if (wide) {
      stackScroll = null;
      return;
    }
    if (open) {
      scrollToY(there + scrolled);
    } else {
      stackScroll = null;
    }
    resetHeader();
  };

  const draw = () =>
    wide
      ? drawWide({ beside, follows, places, sheets })
      : drawNarrow({ barY, edge, fades, openY, places, sheets });

  const settled = () =>
    sheets.every(({ o, picked }) => atRest(o) && atRest(picked));

  /** Both boxes scroll on their own while it flies */
  const findWays = () => {
    for (const sheet of sheets) {
      sheet.way = wayOf(root, sheet.parts);
    }
  };

  const tick = (now: number) => {
    frame = 0;
    if (wide) {
      findWays();
    }
    if (held) {
      before = 0;
      return;
    }
    if (before === 0) {
      // A Back's own scroll came after it: the page stays where this is drawn
      if (!wide && Math.abs(window.scrollY - here) > 1) {
        scrollToY(here);
      }
    } else {
      const dt = Math.min(now - before, 100) / 1000;
      for (const sheet of sheets) {
        sheet.o = stepped(sheet.o, dt);
        sheet.picked = stepped(sheet.picked, dt);
      }
    }
    before = now;
    if (settled()) {
      before = 0;
      land();
      return;
    }
    draw();
    frame = requestAnimationFrame(tick);
  };

  const run = () => {
    if (frame === 0) {
      before = 0;
      frame = requestAnimationFrame(tick);
    }
  };

  const jump = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    for (const sheet of sheets) {
      sheet.o = springAt(sheet.o.to);
      sheet.picked = springAt(sheet.picked.to);
    }
    land();
  };

  const aim = (sheet: Sheet, to: number) => {
    sheet.o = { ...sheet.o, to };
    sheet.picked = { ...sheet.picked, to };
  };

  /** Beside the list the opened page stays until the next one covers it */
  const aimWide = (next: Sheet | null) => {
    const under = next !== null && next.o.to === 1;
    const at = next === null ? -1 : sheets.indexOf(next);
    sheets.forEach((sheet, index) => {
      const on = sheet === next;
      const covered = next !== null && index < at && sheet.o.to === 1;
      const stays = covered && !under;
      sheet.o = { ...sheet.o, to: on || stays ? 1 : 0 };
      sheet.picked = { ...sheet.picked, to: on ? 1 : 0 };
    });
  };

  const go: PassFlight['go'] = (id, { instant = false } = {}) => {
    if ((target?.id ?? null) === id) {
      return;
    }
    if (target && !target.parts.place.isConnected) {
      // The pass is gone (Disconnect): the stack is there again, at once
      sheets = [];
      target = null;
      clean();
      holdColumn(null);
      enter('stack');
      kept.settleSoon();
      // Beside the list the page scrolled nowhere: it stays
      if (!wide) {
        scrollToY(stackScroll ?? 0);
      }
      stackScroll = null;
    }
    if (sheets.length === 0) {
      if (id === null) {
        return;
      }
      wide = matchesNow(WIDE_XL);
    }
    const known = sheets.find((sheet) => sheet.id === id) ?? null;
    const fresh = id !== null && known === null;
    const stacked = fresh && state() === 'stack';
    const from = stacked ? prepare(id) : null;
    if (stacked && !from) {
      // Not on the page
      return;
    }
    const at = fresh && wide ? windowAt() : 0;
    lift(from);
    const taken = fresh ? sheetOf(root, id, from) : null;
    if (taken) {
      sheets = [...sheets, taken];
    }
    const next = known ?? taken;
    target = next;
    // Now that it's known what is covered
    kept.settleSoon();
    for (const sheet of sheets) {
      pathOf(sheet);
      show(sheet, true);
    }
    if (taken) {
      watch(taken);
    }
    if (taken) {
      starts.set(taken.id, at);
      const { inner } = taken.parts;
      if (at > 0 && inner) {
        // It moves down to the window: read again before the first frame
        heights.set(inner, inner.offsetHeight);
        fitPanels();
        taken.way = null;
      }
    }
    if (wide) {
      aimWide(next);
    } else {
      for (const sheet of sheets) {
        aim(sheet, sheet === next ? 1 : 0);
      }
    }
    if (instant || matchesNow(REDUCED_MOTION)) {
      jump();
      if (!instant) {
        section.animate(
          [{ opacity: 0 }, { opacity: 1 }],
          id === null ? FADE_OUT : FADE_IN,
        );
      }
      return;
    }
    // The survey has it when its page was laid out for the press
    if (wide && sheets.some(({ way }) => way === null)) {
      findWays();
    }
    draw();
    run();
  };

  // Open on the first paint (a link to it): taken over as it stands
  const on = find(root, '[data-wallet-pass][data-on]')?.dataset.walletPass;
  if (state() === 'open' && on) {
    const sheet = sheetOf(root, on as AppBrand);
    if (sheet) {
      sheet.o = springAt(1);
      sheet.picked = springAt(1);
      sheets = [sheet];
      target = sheet;
      watch(sheet);
      cover();
    }
  }

  const signal = new AbortController();
  listenForPulls(
    section,
    {
      atTop: () => window.scrollY <= Math.max(0, there) + 1,
      drag: (sheet, o) => {
        for (const other of sheets) {
          const x = other === sheet ? o : Math.min(other.o.x, 1 - o);
          other.o = { ...other.o, v: 0, x };
        }
        draw();
      },
      hold: (now) => {
        held = now;
      },
      isMoving: () => state() === 'moving',
      letGo: (sheet, v, shuts) => {
        sheet.o = { ...sheet.o, v };
        run();
        if (shuts && target === sheet) {
          ask.shut();
        } else if (!shuts && target !== sheet) {
          ask.open(sheet.id);
        }
      },
      lift: (sheet) => {
        lift();
        kept.settleSoon();
        pathOf(sheet);
      },
      resume: run,
      top: () => (wide ? null : top()),
      wayOf: ({ parts }) => places.indexOf(parts.place) * HEAD - openY,
    },
    signal.signal,
  );

  return {
    cover,
    fit: () => {
      const now = matchesNow(WIDE_XL);
      const { height, width } = fitted;
      fitted = { height: window.innerHeight, width: window.innerWidth };
      if (state() === 'moving') {
        if (fitted.width !== width) {
          jump();
        } else if (!wide) {
          // A phone's toolbar came or went: only the bottom edge is elsewhere
          edge += fitted.height - height;
          keepRoom();
        }
      }
      if (fitted.width !== width) {
        holdColumn(null);
      }
      if (now !== wide) {
        wide = now;
        stackScroll = null;
        kept.settleSoon();
      }
    },
    go,
    start: (id) => {
      if (id === null || partsOf(root, id)?.page) {
        go(id);
      }
    },
    stop: () => {
      if (state() === 'moving') {
        leaving = true;
        jump();
      }
      owed?.();
      covering?.();
      sizes?.disconnect();
      kept.settle();
      cancelAnimationFrame(frame);
      signal.abort();
    },
    whenFree: (id, then) => {
      const page = partsOf(root, id)?.page;
      if (page) {
        kept.whenFree(page, then);
      }
    },
  };
}
