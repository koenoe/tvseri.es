import type { AppBrand } from '@/lib/connections/services';
import { type Spring, springAt } from './flight';

/** A head in the stack */
export const HEAD = 72;
/** What's in the panel reaches this far left of it, cut away at rest
    (`OpenedPass`): over the list (340), the gap (32) and a shadow's room */
export const ROOM = 412;

export type Parts = Readonly<{
  action: HTMLElement | null;
  bar: HTMLElement | null;
  blocks: ReadonlyArray<HTMLElement>;
  calm: HTMLElement | null;
  /** From 1280, the pass once more, in the panel: what flies there */
  copy: HTMLElement | null;
  cue: HTMLElement | null;
  ground: HTMLElement | null;
  halo: HTMLElement | null;
  inner: HTMLElement | null;
  /** From 1280, the panel's ground */
  panel: HTMLElement | null;
  page: HTMLElement | null;
  pass: HTMLElement;
  place: HTMLElement;
}>;

/** From 1280: where the panel's pass lies open, and its row in the list, both from the panel */
export type Way = Readonly<{
  /** The panel's cut on its halo, which is wider: top, right, bottom, left */
  halo: readonly [number, number, number, number];
  height: number;
  left: number;
  /** The panel's own height: as high as what's in it */
  panel: number;
  row: Readonly<{ height: number; left: number; top: number; width: number }>;
  top: number;
  width: number;
  /** The panel's top in the window */
  y: number;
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
  /** Null while its page isn't laid out */
  way: Way | null;
};

/** Where the stack lies, and one pass in it, before anything moves */
export type Survey = Readonly<{
  /** The column's height, and its top in the window */
  column: number;
  columnTop: number;
  height: number;
  id: AppBrand;
  /** Its place's height */
  room: number;
  rootTop: number;
  scroll: number;
  sectionTop: number;
  way: Way | null;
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
    copy: page && find(page, '[data-pass-copy]'),
    cue: find(place, '[data-status="cue"]'),
    ground: find(root, `[data-pass-ground="${id}"]`),
    halo: page && find(page, '[data-pass-halo]'),
    inner: page && find(page, '[data-pass-inner]'),
    page,
    panel: page && find(page, '[data-pass-panel]'),
    pass,
    place,
  };
};

/** Read each frame, as the panel sticks while the list scrolls; nothing the flight writes is in it */
export const wayOf = (
  root: HTMLElement,
  { copy, halo, inner, panel, place }: Parts,
): Way | null => {
  if (!copy || !halo || !inner || !panel || copy.offsetWidth === 0) {
    return null;
  }
  // The flight stretches the ground itself (`panel`): read what it lies under
  const from = inner.getBoundingClientRect();
  const list = root.getBoundingClientRect();
  const at = all(root, '[data-wallet-pass]').indexOf(place);
  const above = -halo.offsetTop;
  const before = ROOM - halo.offsetLeft;
  return {
    halo: [
      above,
      halo.offsetWidth - before - panel.offsetWidth,
      halo.offsetHeight - above - panel.offsetHeight,
      before,
    ],
    height: copy.offsetHeight,
    left: copy.offsetLeft - ROOM,
    panel: panel.offsetHeight,
    row: {
      height: place.hasAttribute('data-last') ? place.offsetHeight : HEAD,
      left: list.left - from.left - ROOM,
      top: list.top + at * HEAD - from.top,
      width: place.offsetWidth,
    },
    top: copy.offsetTop,
    width: copy.offsetWidth,
    y: from.top,
  };
};

export const surveyed = (
  root: HTMLElement,
  section: HTMLElement,
  id: AppBrand,
): Survey | null => {
  const parts = partsOf(root, id);
  if (!parts) {
    return null;
  }
  const { pass, place } = parts;
  const column = find(section, '[data-wallet-column]');
  return {
    column: column?.offsetHeight ?? 0,
    columnTop: column?.getBoundingClientRect().top ?? 0,
    height: pass.offsetHeight,
    id,
    room: place.offsetHeight,
    rootTop: root.getBoundingClientRect().top,
    scroll: window.scrollY,
    sectionTop: section.getBoundingClientRect().top,
    way: wayOf(root, parts),
    windowHeight: window.innerHeight,
  };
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
    way: from?.way ?? null,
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
