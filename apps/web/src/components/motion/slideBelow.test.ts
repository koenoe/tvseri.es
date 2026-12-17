// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { after, FOLLOWS, followers, slideBelow } from './slideBelow';
import { MOVE_EASE_CSS, MOVE_MS } from './springs';

type Box = { left: number; right: number; top: number };

/** A block laid out at `box`, drawn `drawn` off it while a slide runs */
function block(box: Box, follows = true) {
  const el = document.createElement('div');
  if (follows) {
    el.setAttribute(FOLLOWS, '');
  }
  const state = { cancel: vi.fn(), drawn: 0 };
  el.getBoundingClientRect = () =>
    ({ ...box, top: box.top + state.drawn }) as DOMRect;
  const animate = vi.fn(
    () => ({ cancel: state.cancel }) as unknown as Animation,
  );
  el.animate = animate;
  document.body.append(el);
  return { animate, el, state };
}

const AREA = { bottom: 500, left: 0, right: 420 };

describe('slideBelow', () => {
  it('slides what sits under the block from where it was, on move', () => {
    document.body.replaceChildren();
    const under = block({ left: 0, right: 420, top: 520 });
    slideBelow(followers(), AREA, -80, false);
    expect(under.animate).toHaveBeenCalledWith(
      [{ transform: 'translateY(-80px)' }, { transform: 'none' }],
      { duration: MOVE_MS, easing: MOVE_EASE_CSS },
    );
  });

  it('leaves what sits beside it, above it, or isn’t marked', () => {
    document.body.replaceChildren();
    const beside = block({ left: 468, right: 900, top: 520 });
    const above = block({ left: 0, right: 420, top: 100 });
    const unmarked = block({ left: 0, right: 420, top: 600 }, false);
    slideBelow(followers(), AREA, 80, false);
    expect(beside.animate).not.toHaveBeenCalled();
    expect(above.animate).not.toHaveBeenCalled();
    expect(unmarked.animate).not.toHaveBeenCalled();
  });

  it('starts a block caught mid-slide from where it is drawn', () => {
    document.body.replaceChildren();
    const under = block({ left: 0, right: 420, top: 520 });
    slideBelow(followers(), AREA, 80, false);
    under.state.drawn = 30;
    under.state.cancel.mockImplementation(() => {
      under.state.drawn = 0;
    });
    slideBelow(followers(), AREA, 40, false);
    expect(under.state.cancel).toHaveBeenCalled();
    expect(under.animate).toHaveBeenLastCalledWith(
      [{ transform: 'translateY(70px)' }, { transform: 'none' }],
      expect.anything(),
    );
  });

  it('moves nothing with Reduce Motion, or when the height held', () => {
    document.body.replaceChildren();
    const under = block({ left: 0, right: 420, top: 520 });
    slideBelow(followers(), AREA, 80, true);
    slideBelow(followers(), AREA, 0, false);
    expect(under.animate).not.toHaveBeenCalled();
  });
});

describe('after', () => {
  it('lists what follows a block: its siblings, then its parents’', () => {
    document.body.replaceChildren();
    const column = document.createElement('div');
    const card = document.createElement('section');
    const row = document.createElement('div');
    const footer = document.createElement('footer');
    column.append(card, row);
    document.body.append(column, footer);
    expect(after(card)).toEqual([row, footer]);
  });
});
