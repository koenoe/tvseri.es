// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import HoldsPlace from './HoldsPlace';

/** What is above the block, and how far each box is scrolled */
let above = 0;
let page = 0;
let panel = 0;

const opened = (
  paused: boolean,
  state: 'open' | 'stack' = 'open',
  wide = false,
) => (
  <div data-wallet={state}>
    <div data-on={state === 'open' ? '' : undefined} data-pass-page="plex">
      <div data-pass-inner="" style={{ overflowY: wide ? 'auto' : undefined }}>
        <HoldsPlace when={paused}>options</HoldsPlace>
      </div>
    </div>
  </div>
);

describe('HoldsPlace', () => {
  beforeEach(() => {
    above = 300;
    page = 120;
    panel = 0;
    vi.stubGlobal('scrollBy', ({ top }: ScrollToOptions) => {
      page += top ?? 0;
    });
    Element.prototype.scrollBy = (options) => {
      panel += typeof options === 'object' ? (options.top ?? 0) : 0;
    };
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(0, above - page - panel, 300, 64),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(Element.prototype, 'scrollBy');
  });

  /** The change above comes with the commit, after the place was read */
  const change = (
    view: ReturnType<typeof render>,
    next: Parameters<typeof opened>,
    to: number,
  ) => {
    const read = vi.mocked(Element.prototype.getBoundingClientRect);
    read.mockImplementationOnce(() => {
      const was = new DOMRect(0, above - page - panel, 300, 64);
      above = to;
      return was;
    });
    view.rerender(opened(...next));
  };

  it.each([
    ['the page', false],
    ['the panel', true],
  ])('%s takes what came and went above it', (_, wide) => {
    const view = render(opened(false, 'open', wide));
    change(view, [true, 'open', wide], 376);
    expect([page, panel]).toEqual(wide ? [120, 76] : [196, 0]);
    change(view, [false, 'open', wide], 300);
    expect([page, panel]).toEqual([120, 0]);
  });

  it('leaves the scroll alone once its pass is back in the stack', () => {
    const view = render(opened(false, 'stack'));
    view.rerender(opened(true, 'stack'));
    expect(page).toBe(120);
  });
});
