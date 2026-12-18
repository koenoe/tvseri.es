import type { AppBrand } from '@/lib/connections/services';
import { type Spring, springAt } from './flight';

/** A head in the stack */
export const HEAD = 72;

export type Parts = Readonly<{
  action: HTMLElement | null;
  bar: HTMLElement | null;
  blocks: ReadonlyArray<HTMLElement>;
  calm: HTMLElement | null;
  cue: HTMLElement | null;
  ground: HTMLElement | null;
  inner: HTMLElement | null;
  mover: HTMLElement | null;
  page: HTMLElement | null;
  pass: HTMLElement;
  place: HTMLElement;
}>;

export type Sheet = {
  /** From 1280, what it loses of its height in the list: all but its head */
  cut: number;
  /** Its pass's whole height */
  height: number;
  readonly id: AppBrand;
  /** Open, 0 to 1 */
  o: Spring;
  /** How far it sticks out under the stack's end */
  over: number;
  parts: Parts;
  /** From 1280, the pass's own place in the list, 0 to 1 */
  picked: Spring;
};

/** Where the stack lies, and one pass in it, before anything moves */
export type Survey = Readonly<{
  height: number;
  id: AppBrand;
  /** Its place's height */
  room: number;
  rootTop: number;
  scroll: number;
  sectionTop: number;
  windowHeight: number;
}>;

export const find = (root: ParentNode, selector: string) =>
  root.querySelector<HTMLElement>(selector);
export const all = (root: ParentNode, selector: string) =>
  Array.from(root.querySelectorAll<HTMLElement>(selector));

/** A line only a reader hears (`PassPairing`) takes no turn: the first block would come late */
const isBlock = (element: Element): element is HTMLElement =>
  element instanceof HTMLElement && !element.classList.contains('sr-only');

/** One pass's own elements; null where it isn't on the page */
export const partsOf = (root: HTMLElement, id: AppBrand): Parts | null => {
  const place = find(root, `[data-wallet-pass="${id}"]`);
  const pass = place && find(place, 'article');
  if (!place || !pass) {
    return null;
  }
  const page = find(root, `[data-pass-page="${id}"]`);
  const blocks = page && find(page, '[data-pass-blocks]');
  return {
    action: find(place, '[data-head-action]'),
    bar: page && find(page, '[data-pass-bar]'),
    blocks: blocks ? Array.from(blocks.children).filter(isBlock) : [],
    calm: find(place, '[data-status="calm"]'),
    cue: find(place, '[data-status="cue"]'),
    ground: find(root, `[data-pass-ground="${id}"]`),
    inner: page && find(page, '[data-pass-inner]'),
    mover: page && find(page, '[data-pass-mover]'),
    page,
    pass,
    place,
  };
};

export const surveyed = (
  root: HTMLElement,
  section: HTMLElement,
  id: AppBrand,
): Survey | null => {
  const place = find(root, `[data-wallet-pass="${id}"]`);
  const pass = place && find(place, 'article');
  return place && pass
    ? {
        height: pass.offsetHeight,
        id,
        room: place.offsetHeight,
        rootTop: root.getBoundingClientRect().top,
        scroll: window.scrollY,
        sectionTop: section.getBoundingClientRect().top,
        windowHeight: window.innerHeight,
      }
    : null;
};

const sized = (sheet: Sheet, height: number, room: number) => {
  sheet.height = height;
  sheet.cut = room - HEAD;
  sheet.over = height - room;
};

/** Its sizes in the stack: all read before any is written, or the page is laid out again for each */
export const measure = (sheet: Sheet) => {
  const { pass, place } = sheet.parts;
  sized(sheet, pass.offsetHeight, place.offsetHeight);
};

/** A pass on its way out of the stack */
export const sheetOf = (
  root: HTMLElement,
  id: AppBrand,
  from: Survey | null = null,
): Sheet | null => {
  const parts = partsOf(root, id);
  if (!parts) {
    return null;
  }
  const sheet: Sheet = {
    cut: 0,
    height: 0,
    id,
    o: springAt(0),
    over: 0,
    parts,
    picked: springAt(0),
  };
  if (from) {
    sized(sheet, from.height, from.room);
  } else {
    measure(sheet);
  }
  return sheet;
};

export const show = (sheet: Sheet, on: boolean) => {
  for (const part of [
    sheet.parts.place,
    sheet.parts.page,
    sheet.parts.ground,
  ]) {
    part?.toggleAttribute('data-on', on);
  }
};
