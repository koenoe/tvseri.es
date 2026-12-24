// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createPassFlight, type PassFlight } from './passFlight';

const scrollTo = vi.fn();
let flight: PassFlight;
let root: HTMLElement;

const pass = (id: string) => `
  <div data-pass-page="${id}"></div>
  <div data-wallet-pass="${id}"><article></article></div>`;

const size = (width: number, height: number) => {
  vi.stubGlobal('innerWidth', width);
  vi.stubGlobal('innerHeight', height);
};

/** The stack in a window this wide; reduced motion lands at once */
const stack = (width: number, { still = false } = {}) => {
  size(width, 800);
  vi.stubGlobal('matchMedia', (query: string) => {
    const rem = /width >= ([\d.]+)rem/.exec(query)?.[1];
    return { matches: rem ? width >= Number(rem) * 16 : still };
  });
  document.body.innerHTML = `<section data-connected-apps><div data-wallet="stack">${pass('netflix')}${pass('bbc')}</div></section>`;
  root = document.querySelector<HTMLElement>('[data-wallet]') as HTMLElement;
  flight = createPassFlight(root, {
    landed: vi.fn(),
    open: vi.fn(),
    shut: vi.fn(),
  });
};

beforeEach(() => {
  scrollTo.mockReset();
  vi.stubGlobal('scrollTo', scrollTo);
  Element.prototype.animate ??= vi.fn();
});

afterEach(() => {
  flight.stop();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('passFlight', () => {
  // A Disconnect: the list never moved beside the panel, so nor does the page
  it.each([
    [1440, 0],
    [390, 1],
  ])(
    'at %i, an open pass that is gone scrolls the page %i times',
    (width, times) => {
      stack(width, { still: true });
      flight.go('netflix');
      root.querySelector('[data-wallet-pass="netflix"]')?.remove();
      scrollTo.mockClear();
      flight.go(null);
      expect(root.dataset.wallet).toBe('stack');
      expect(scrollTo).toHaveBeenCalledTimes(times);
    },
  );

  // A read after a write lays the page out again, in the press itself
  it.each([390, 1440])(
    'at %i, a press reads the page as it lies, before it writes anything',
    (width) => {
      stack(width);
      const order: string[] = [];
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
        () => {
          order.push('read');
          return new DOMRect();
        },
      );
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
        () => {
          order.push(root.dataset.wallet === 'stack' ? 'read' : 'late');
          return 94;
        },
      );
      flight.start('netflix');
      expect(root.dataset.wallet).toBe('moving');
      expect(order).toContain('read');
      expect(order).not.toContain('late');
    },
  );

  it('a press on one whose page isn’t drawn waits for it', () => {
    stack(390);
    root.querySelector('[data-pass-page="bbc"]')?.remove();
    flight.start('bbc');
    expect(root.dataset.wallet).toBe('stack');
    flight.go('bbc');
    expect(root.dataset.wallet).toBe('moving');
  });

  // React puts the line in and out around a press: counted, the blocks of a
  // service came a step later than Plex's, and closed at another time
  it('a line only a reader hears takes no block’s turn', () => {
    stack(390);
    const page = root.querySelector('[data-pass-page="netflix"]');
    if (page) {
      page.innerHTML =
        '<div data-pass-blocks><p class="sr-only"></p><section></section></div>';
    }
    flight.start('netflix');
    expect(page?.querySelector('p')?.style.transform).toBe('');
    expect(page?.querySelector('section')?.style.transform).not.toBe('');
  });

  // Laid out, so going back shows it and lays nothing out; inert, as it is unseen
  it('an open pass keeps the others laid out, inert until it goes back', async () => {
    stack(390, { still: true });
    flight.start('netflix');
    const other = root.querySelector('[data-wallet-pass="bbc"]');
    expect(other?.hasAttribute('data-kept')).toBe(true);
    await vi.waitFor(() => expect(other?.hasAttribute('inert')).toBe(true));
    const open = root.querySelector('[data-wallet-pass="netflix"]');
    expect(open?.hasAttribute('inert')).toBe(false);
    flight.start(null);
    await vi.waitFor(() => expect(other?.hasAttribute('inert')).toBe(false));
  });

  it('a pass that streams in under one a link opened is out of reach too', async () => {
    stack(390);
    flight.stop();
    root.dataset.wallet = 'open';
    root.querySelector('[data-wallet-pass]')?.toggleAttribute('data-on', true);
    flight = createPassFlight(root, {
      landed: vi.fn(),
      open: vi.fn(),
      shut: vi.fn(),
    });
    const bbc = root.querySelector('[data-wallet-pass="bbc"]');
    await vi.waitFor(() => expect(bbc?.hasAttribute('inert')).toBe(true));
    root.insertAdjacentHTML('beforeend', pass('prime'));
    flight.cover();
    const late = root.querySelector('[data-wallet-pass="prime"]');
    await vi.waitFor(() => expect(late?.hasAttribute('inert')).toBe(true));
  });

  it('another pass pressed mid-flight: its page is let go at once, not once it lands', async () => {
    stack(1440);
    flight.go('netflix');
    const page = root.querySelector('[data-pass-page="bbc"]');
    await vi.waitFor(() => expect(page?.hasAttribute('inert')).toBe(true));
    flight.go('bbc');
    await vi.waitFor(() => expect(page?.hasAttribute('inert')).toBe(false), {
      interval: 5,
    });
    expect(root.dataset.wallet).toBe('moving');
  });

  // The panel's round corners let it through: a white speck beside the pass
  it('at 1440, what lies under the panel stays gone from one open pass to the next', () => {
    stack(1440, { still: true });
    root.insertAdjacentHTML('afterend', '<div data-wallet-beside></div>');
    const beside = document.querySelector<HTMLElement>('[data-wallet-beside]');
    flight.go('netflix');
    expect(root.dataset.wallet).toBe('open');
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('width'),
    }));
    flight.go('bbc');
    expect(root.dataset.wallet).toBe('moving');
    expect(beside?.style.opacity).toBe('0');
    flight.stop();
    expect(beside?.style.opacity).toBe('');
  });

  it('at 1440, the pass starts right over its own row, cut to it', () => {
    stack(1440);
    const page = root.querySelector('[data-pass-page="bbc"]');
    if (!page) {
      throw new Error('no page');
    }
    page.innerHTML =
      '<i data-pass-panel></i><div data-pass-inner><i data-pass-halo></i><div data-pass-copy><article></article></div></div>';
    const copy = page.querySelector<HTMLElement>('[data-pass-copy]');
    const halo = page.querySelector<HTMLElement>('[data-pass-halo]');
    const boxes = new Map<Element | null, Partial<Record<string, number>>>([
      [root, { left: 100, top: -40 }],
      [
        page.querySelector('[data-pass-panel]'),
        { offsetHeight: 736, offsetWidth: 532 },
      ],
      // The panel's left (472) less the room it reaches over the list (412)
      [page.querySelector('[data-pass-inner]'), { left: 60, top: 32 }],
      [
        halo,
        {
          offsetHeight: 660,
          offsetLeft: 170,
          offsetTop: -116,
          offsetWidth: 1016,
        },
      ],
      [
        copy,
        { offsetHeight: 268, offsetLeft: 436, offsetTop: 80, offsetWidth: 484 },
      ],
      [root.querySelector('[data-wallet-pass="bbc"]'), { offsetWidth: 340 }],
    ]);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: Element) {
        const box = boxes.get(this);
        return new DOMRect(box?.left, box?.top);
      },
    );
    for (const side of [
      'offsetHeight',
      'offsetLeft',
      'offsetTop',
      'offsetWidth',
    ] as const) {
      vi.spyOn(HTMLElement.prototype, side, 'get').mockImplementation(function (
        this: HTMLElement,
      ) {
        return boxes.get(this)?.[side] ?? 0;
      });
    }
    flight.go('bbc');
    // From (24, 80) in the panel to the second row: (100, -40 + 72) on screen
    expect(copy?.style.transform).toBe('translate3d(-396px, -80px, 0px)');
    expect(copy?.querySelector('article')?.style.clipPath).toBe(
      'inset(0px 144px 196px 0px round 22px)',
    );
    // The light ends where the panel does: beside it, it was a strip in the gap
    expect(halo?.style.clipPath).toBe('inset(116px 242px -192px round 22px)');
  });

  // Reported Dec 2026: a high panel stood behind the short one that came over
  // it, and was gone in one frame once that landed
  it('at 1440, from one pass to the next the ground goes from the one height to the other', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (tick: FrameRequestCallback) =>
      frames.push(tick),
    );
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    stack(1440, { still: true });
    const sizes = new Map<Element, number>();
    for (const [id, height] of [
      ['netflix', 1000],
      ['bbc', 400],
    ] as const) {
      const page = root.querySelector(`[data-pass-page="${id}"]`);
      if (!page) {
        throw new Error('no page');
      }
      page.innerHTML =
        '<i data-pass-panel></i><div data-pass-inner><i data-pass-halo></i><div data-pass-copy><article></article></div></div>';
      for (const part of page.querySelectorAll('*')) {
        sizes.set(part, height);
      }
    }
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(484);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
      function (this: HTMLElement) {
        return sizes.get(this) ?? 0;
      },
    );
    flight.go('netflix');
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('width'),
    }));
    flight.go('bbc');
    /** How high each pass's ground is drawn */
    const drawn = () =>
      [
        ['netflix', 1000],
        ['bbc', 400],
      ].map(([id, height]) => {
        const ground = root.querySelector<HTMLElement>(
          `[data-pass-page="${id}"] [data-pass-panel]`,
        );
        const by = /scaleY\(([\d.]+)\)/.exec(ground?.style.transform ?? '');
        return Number(by?.[1]) * Number(height);
      });
    const heights: number[] = [];
    let now = 1000;
    while (root.dataset.wallet === 'moving' && now < 5000) {
      const [one, other] = drawn();
      // jsdom keeps three decimals of a transform
      expect(one).toBeCloseTo(other as number, 1);
      // Its light too: cut at its own foot it was a hard line across the ground
      const light = root.querySelector<HTMLElement>(
        '[data-pass-page="bbc"] [data-pass-halo]',
      );
      const cut = /inset\(\S+ \S+ (-?[\d.]+)px/.exec(
        light?.style.clipPath ?? '',
      );
      expect(400 - Number(cut?.[1])).toBeCloseTo(one as number, 1);
      heights.push(one as number);
      now += 1000 / 120;
      frames.shift()?.(now);
    }
    expect(heights[0]).toBeCloseTo(1000, 1);
    // It arrives: what the landing takes away can't be seen
    expect(heights.at(-1)).toBeLessThan(402);
    for (const [index, height] of heights.entries()) {
      const last = heights[index - 1] ?? 1000;
      expect(height).toBeLessThanOrEqual(last);
      expect(last - height).toBeLessThan(60);
    }
    expect(root.dataset.wallet).toBe('open');
    const ground = root.querySelector<HTMLElement>(
      '[data-pass-page="bbc"] [data-pass-panel]',
    );
    expect(ground?.style.transform).toBe('');
    expect(ground?.style.borderRadius).toBe('');
  });

  // Reported twice (Dec 2026): a panel of a fixed height hid the foot of a
  // long page and left a short one's empty
  it('at 1440, the column makes room for a panel as high as what is in it', () => {
    let measured: ResizeObserverCallback = () => {};
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: ResizeObserverCallback) {
          measured = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    stack(1440, { still: true });
    const column = document.createElement('div');
    column.dataset.walletColumn = '';
    root.replaceWith(column);
    column.append(root);
    const page = root.querySelector<HTMLElement>('[data-pass-page="bbc"]');
    if (!page) {
      throw new Error('no page');
    }
    page.innerHTML = '<div data-pass-inner></div>';
    const inner = page.querySelector<HTMLElement>('[data-pass-inner]');
    flight.go('bbc');
    for (const height of [1240, 520]) {
      vi.spyOn(inner as HTMLElement, 'offsetHeight', 'get').mockReturnValue(
        height,
      );
      measured(
        [{ target: inner } as unknown as ResizeObserverEntry],
        {} as ResizeObserver,
      );
      expect(page.style.getPropertyValue('--panel-h')).toBe(`${height}px`);
      // Opened with the column at the window's top: it starts 32 under it
      expect(page.style.getPropertyValue('--panel-at')).toBe('32px');
      expect(column.style.getPropertyValue('--panel-h')).toBe(
        `${height + 32}px`,
      );
    }
  });

  it('a phone’s toolbar coming or going leaves a pass moving; another width lands it', () => {
    stack(390);
    flight.go('netflix');
    size(390, 860);
    flight.fit();
    expect(root.dataset.wallet).toBe('moving');
    size(844, 390);
    flight.fit();
    expect(root.dataset.wallet).toBe('open');
  });

  describe('a pull at 390', () => {
    const ask = { landed: vi.fn(), open: vi.fn(), shut: vi.fn() };
    const touch = (type: string, at: number, y: number) => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperties(event, {
        timeStamp: { value: at },
        touches: {
          value: type === 'touchend' ? [] : [{ clientX: 100, clientY: y }],
        },
      });
      root.dispatchEvent(event);
      return event;
    };
    /** How far the other one is out of the way */
    const other = () =>
      root.querySelector<HTMLElement>('[data-wallet-pass="bbc"]')?.style
        .transform;

    beforeEach(() => {
      stack(390, { still: true });
      flight.stop();
      flight = createPassFlight(root, ask);
      flight.go('netflix');
      vi.clearAllMocks();
    });

    it('moves the pass with the finger, and let go past half puts it back', () => {
      touch('touchstart', 0, 100);
      expect(touch('touchmove', 10, 104).defaultPrevented).toBe(false);
      expect(root.dataset.wallet).toBe('open');
      expect(touch('touchmove', 20, 120).defaultPrevented).toBe(true);
      expect(root.dataset.wallet).toBe('moving');
      const from = other();
      touch('touchmove', 30, 240);
      expect(other()).not.toBe(from);
      touch('touchend', 200, 0);
      expect(ask.shut).toHaveBeenCalledOnce();
    });

    it('let go short of it, the pass stays open', () => {
      touch('touchstart', 0, 100);
      touch('touchmove', 20, 120);
      touch('touchmove', 30, 130);
      touch('touchend', 200, 0);
      expect(ask.shut).not.toHaveBeenCalled();
      expect(ask.open).not.toHaveBeenCalled();
    });

    it('a pull up is the page’s own scroll', () => {
      touch('touchstart', 0, 300);
      expect(touch('touchmove', 20, 200).defaultPrevented).toBe(false);
      expect(root.dataset.wallet).toBe('open');
    });

    it('caught on its way back and let go near its place, it opens again', () => {
      vi.stubGlobal('matchMedia', () => ({ matches: false }));
      flight.go(null);
      touch('touchstart', 0, 100);
      touch('touchmove', 20, 120);
      touch('touchend', 200, 0);
      expect(ask.open).toHaveBeenCalledExactlyOnceWith('netflix');
    });
  });
});
