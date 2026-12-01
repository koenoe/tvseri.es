// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { keepInView, scrollParent } from './keepInView';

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
