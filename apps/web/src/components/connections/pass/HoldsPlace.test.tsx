// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import HoldsPlace from './HoldsPlace';

/** What is above the block, and how far the page is scrolled */
let above = 0;
let page = 0;

const opened = (paused: boolean, state: 'open' | 'stack' = 'open') => (
  <div data-wallet={state}>
    <div data-on={state === 'open' ? '' : undefined} data-pass-page="plex">
      <HoldsPlace when={paused}>options</HoldsPlace>
    </div>
  </div>
);

describe('HoldsPlace', () => {
  beforeEach(() => {
    above = 300;
    page = 120;
    vi.stubGlobal('scrollBy', ({ top }: ScrollToOptions) => {
      page += top ?? 0;
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(0, above - page, 300, 64),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  /** The change above comes with the commit, after the place was read */
  const change = (
    view: ReturnType<typeof render>,
    next: Parameters<typeof opened>,
    to: number,
  ) => {
    const read = vi.mocked(Element.prototype.getBoundingClientRect);
    read.mockImplementationOnce(() => {
      const was = new DOMRect(0, above - page, 300, 64);
      above = to;
      return was;
    });
    view.rerender(opened(...next));
  };

  it('the page takes what came and went above it', () => {
    const view = render(opened(false));
    change(view, [true], 376);
    expect(page).toBe(196);
    change(view, [false], 300);
    expect(page).toBe(120);
  });

  it('leaves the scroll alone once its pass is back in the stack', () => {
    const view = render(opened(false, 'stack'));
    view.rerender(opened(true, 'stack'));
    expect(page).toBe(120);
  });
});
