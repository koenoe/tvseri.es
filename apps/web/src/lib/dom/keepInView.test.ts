// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { keepInView, scrollParent, scrollsIntoView } from './keepInView';

/**
 * A 200px box at y=100 with 1000px of content, and a part of it at
 * `top`..`top + height` in the content (jsdom draws nothing: the boxes are
 * set by hand, and follow the box's scroll)
 */
const layout = (top: number, height: number, scrollTop = 0) => {
  const box = document.createElement('div');
  const part = document.createElement('div');
  box.append(part);
  Object.defineProperty(box, 'clientHeight', { value: 200 });
  Object.defineProperty(box, 'clientTop', { value: 1 });
  box.scrollTop = scrollTop;
  box.getBoundingClientRect = () => new DOMRect(0, 100, 300, 202);
  part.getBoundingClientRect = () =>
    new DOMRect(0, 101 + top - box.scrollTop, 300, height);
  return { box, part };
};

describe('keepInView (scrolls the box only, never the page)', () => {
  it('leaves a part already in view where it is', () => {
    const { box, part } = layout(120, 60, 100);
    keepInView(box, part);
    expect(box.scrollTop).toBe(100);
  });

  it('brings a part below the edge up to the bottom edge', () => {
    const { box, part } = layout(300, 80, 50);
    keepInView(box, part);
    expect(box.scrollTop).toBe(180);
  });

  it('brings a part above the edge down to the top edge', () => {
    const { box, part } = layout(40, 60, 100);
    keepInView(box, part);
    expect(box.scrollTop).toBe(40);
  });

  it('a part taller than the box shows its top', () => {
    const { box, part } = layout(300, 500, 0);
    keepInView(box, part);
    expect(box.scrollTop).toBe(300);
  });
});

describe('scrollParent', () => {
  it('is the nearest box that scrolls on its own', () => {
    const outer = document.createElement('div');
    outer.style.overflowY = 'auto';
    const middle = document.createElement('div');
    const node = document.createElement('div');
    outer.append(middle);
    middle.append(node);
    document.body.append(outer);
    expect(scrollParent(node)).toBe(outer);
    expect(scrollParent(outer)).toBeNull();
    outer.remove();
  });
});

describe('scrollsIntoView', () => {
  afterEach(() => vi.unstubAllGlobals());

  const opened = (top: number, height: number, scrollTop = 0) => {
    const { box, part } = layout(top, height, scrollTop);
    box.style.overflowY = 'auto';
    document.body.append(box);
    box.scrollTo = ((to: ScrollToOptions) => {
      box.scrollTop = to.top ?? 0;
    }) as typeof box.scrollTo;
    return { box, part };
  };

  it('is nothing to do where the part fits with its air', () => {
    expect(scrollsIntoView(opened(120, 60).part)).toBeNull();
  });

  it('takes its box as far as the part has come, and no further', () => {
    const { box, part } = opened(250, 80, 100);
    const scroll = scrollsIntoView(part);
    expect(box.scrollTop).toBe(100);
    scroll?.(0.5);
    const half = box.scrollTop;
    scroll?.(1);
    // 80 high from 250, its air under it, at the box's foot
    expect(box.scrollTop).toBe(250 + 1 + 80 + 16 - 202);
    expect(half).toBe((100 + box.scrollTop) / 2);
  });

  it('shows the top of a part taller than its box', () => {
    const { box, part } = opened(250, 500, 100);
    scrollsIntoView(part)?.(1);
    expect(box.scrollTop).toBe(251);
  });

  it('counts only what of the box is in the window', () => {
    vi.stubGlobal('innerHeight', 250);
    const { box, part } = opened(250, 80, 100);
    scrollsIntoView(part)?.(1);
    expect(box.scrollTop).toBe(250 + 1 + 80 + 16 - 150);
  });

  it('lets go once the viewer scrolls', () => {
    const { box, part } = opened(250, 80, 100);
    const scroll = scrollsIntoView(part);
    scroll?.(0.2);
    box.scrollTop = 40;
    scroll?.(0.6);
    scroll?.(1);
    expect(box.scrollTop).toBe(40);
  });

  it('is there at once with reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { box, part } = opened(250, 80, 100);
    expect(scrollsIntoView(part)).toBeNull();
    expect(box.scrollTop).toBe(145);
  });
});
