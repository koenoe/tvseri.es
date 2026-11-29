import { boxAt, type GlideBox } from '@/components/motion/glide';

import { iconSlide } from './tabs';

/** An icon's slide under way: its animation and the boxes it runs between */
type Slide = Readonly<{ animation: Animation; from: GlideBox; to: GlideBox }>;
const sliding = new WeakMap<Element, Slide>();

const iconsOf = (row: HTMLElement) =>
  Array.from(row.querySelectorAll('a > svg'));

/** Where a slide draws its icon now; nothing once it has ended */
function drawnBox(icon: Element): GlideBox | undefined {
  const slide = sliding.get(icon);
  if (slide?.animation.playState !== 'running') {
    return undefined;
  }
  const progress = slide.animation.effect?.getComputedTiming().progress ?? 1;
  return boxAt(slide.from, slide.to, progress);
}

/** An icon's box in its row's coordinates, so the row moving on screen (the page scrolls to the top) doesn't count */
function boxIn(row: DOMRect, icon: Element): GlideBox {
  const box = icon.getBoundingClientRect();
  return { left: box.left - row.left, width: box.width };
}

/**
 * At a press on a phone tab: where each icon sits, before the row reflows.
 * An icon still sliding counts at the place it slides to (its box without
 * the slide); if it is still sliding when the new tab opens, it goes on
 * from where it is drawn then (`slideIcons`).
 */
export function iconBoxes(row: HTMLElement): ReadonlyMap<Element, GlideBox> {
  const rowBox = row.getBoundingClientRect();
  const boxes = new Map<Element, GlideBox>();
  for (const icon of iconsOf(row)) {
    const slide = sliding.get(icon);
    boxes.set(
      icon,
      slide?.animation.playState === 'running' ? slide.to : boxIn(rowBox, icon),
    );
  }
  return boxes;
}

/**
 * The phone tabs' icons move with the fill's glide (its `timing`) when the
 * row reflows: each from where it was (`before`, or mid-slide where it is
 * drawn) to its new place, by transform only. Every start is read before
 * any slide is cancelled, and every end after, so the row lays out once.
 * On desktop nothing moves: the pills keep their places.
 */
export function slideIcons(
  row: HTMLElement,
  before: ReadonlyMap<Element, GlideBox>,
  timing: KeyframeAnimationOptions,
): void {
  const starts = iconsOf(row).map(
    (icon) => [icon, drawnBox(icon) ?? before.get(icon)] as const,
  );
  for (const [icon] of starts) {
    sliding.get(icon)?.animation.cancel();
    sliding.delete(icon);
  }
  const rowBox = row.getBoundingClientRect();
  const ends = starts.map(([icon]) => boxIn(rowBox, icon));
  starts.forEach(([icon, from], index) => {
    const to = ends[index];
    if (
      !from ||
      !to ||
      (Math.abs(from.left - to.left) < 0.5 && from.width === to.width)
    ) {
      return;
    }
    const animation = icon.animate(iconSlide(from, to), timing);
    sliding.set(icon, { animation, from, to });
  });
}
