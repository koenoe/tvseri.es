// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { loadedAt } from '@/lib/navigation/testing/loadedAt';

const nav = vi.hoisted(() => ({ segment: null as string | null }));
vi.mock('next/navigation', () => ({
  useSelectedLayoutSegment: () => nav.segment,
}));

import TabLinks from './TabLinks';

const animate = vi.fn();

/** Each tab's box in the row (jsdom lays nothing out) */
const LEFT: Readonly<Record<string, number>> = {
  Calendar: 120,
  Circle: 480,
  History: 360,
  Library: 240,
  Overview: 0,
  Stats: 600,
};
const boxOf = (element: HTMLElement) => LEFT[element.textContent ?? ''];

/** Each tab's icon on screen, by its tab; the row starts at 0 */
let icons: Readonly<Record<string, Readonly<{ left: number; width: number }>>> =
  {};
const iconBox = (element: Element) => {
  const icon = icons[element.closest('a')?.textContent ?? ''];
  return icon ? new DOMRect(icon.left, 0, icon.width, icon.width) : null;
};

/** The calls that slid an icon (an svg), not the fill */
const slides = () =>
  animate.mock.calls.filter(
    (_, index) => animate.mock.contexts[index] instanceof SVGElement,
  );

beforeEach(() => {
  nav.segment = null;
  animate.mockReset();
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      addEventListener: () => undefined,
      matches: false,
      removeEventListener: () => undefined,
    })),
  );
  Object.defineProperty(HTMLElement.prototype, 'offsetLeft', {
    configurable: true,
    get(this: HTMLElement) {
      return boxOf(this) ?? 0;
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
    configurable: true,
    get(this: HTMLElement) {
      return boxOf(this) === undefined ? 0 : 110;
    },
  });
  Element.prototype.animate = animate;
  icons = {};
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: Element) {
      return iconBox(this) ?? new DOMRect(0, 0, 0, 0);
    },
  );
  HTMLElement.prototype.scrollTo = () => undefined;
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const tabs = () => (
  <nav>
    <div>
      <TabLinks statsHref="/u/robin/stats/2026" username="robin" />
    </div>
  </nav>
);

describe('TabLinks', () => {
  it('draws the highlight in place on the first paint', () => {
    render(tabs());
    expect(animate).not.toHaveBeenCalled();
  });

  it('glides the highlight from the old tab to the one pressed', () => {
    const { rerender } = render(tabs());
    fireEvent.click(screen.getByRole('link', { name: 'Library' }));
    nav.segment = 'library';
    rerender(tabs());
    const [frames, options] = animate.mock.calls[0] ?? [];
    expect((frames as Keyframe[])[0]?.transform).toBe(
      'translateX(-240px) scaleX(1)',
    );
    expect(options).toMatchObject({ pseudoElement: '::before' });
  });

  // the open tab is wider on a phone: Overview's icon moves right as it
  // closes, and Library's left as it opens
  it('slides each icon from where it was to its place in the reflowed row', () => {
    icons = {
      Library: { left: 152, width: 20 },
      Overview: { left: 16, width: 18 },
    };
    const { rerender } = render(tabs());
    fireEvent.click(screen.getByRole('link', { name: 'Library' }));
    icons = {
      Library: { left: 112, width: 18 },
      Overview: { left: 17, width: 20 },
    };
    nav.segment = 'library';
    rerender(tabs());
    const transforms = slides().map(
      ([frames]) => (frames as Keyframe[])[0]?.transform,
    );
    expect(transforms).toEqual([
      'translateX(-1px) scale(0.9)',
      'translateX(40px) scale(1.1111111111111112)',
    ]);
  });

  it('draws six tabs on every profile, each a page of its own', () => {
    render(tabs());
    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Overview',
      'Calendar',
      'Library',
      'History',
      'Circle',
      'Stats',
    ]);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/u/robin',
      '/u/robin/calendar',
      '/u/robin/library',
      '/u/robin/history',
      '/u/robin/circle',
      '/u/robin/stats/2026',
    ]);
  });

  it('keeps every tab’s name for assistive tech, the open one marked', () => {
    nav.segment = 'history';
    render(tabs());
    expect(screen.getByRole('link', { name: 'Calendar' })).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: 'History' })
        .getAttribute('aria-current'),
    ).toBe('page');
  });

  it('jumps on Back or Forward: no press, no glide', () => {
    const { rerender } = render(tabs());
    nav.segment = 'history';
    rerender(tabs());
    expect(animate).not.toHaveBeenCalled();
  });

  // a click elsewhere hydrates its own island first and can navigate before
  // the tabs hydrate: they then hydrate on Calendar over Overview's HTML, and
  // React keeps the server's attributes (CI: Overview stayed marked)
  it('marks the open tab when it hydrates after a navigation away from the page the server drew', async () => {
    const container = document.createElement('div');
    container.innerHTML = renderToString(tabs());
    document.body.append(container);
    loadedAt('/u/robin', '/u/robin/calendar');
    nav.segment = 'calendar';
    await act(async () => {
      hydrateRoot(container, tabs(), { onRecoverableError: () => undefined });
    });
    const marked = [...container.querySelectorAll('a[aria-current="page"]')];
    expect(marked.map((link) => link.textContent)).toEqual(['Calendar']);
    container.remove();
  });
});
