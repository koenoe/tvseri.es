// @vitest-environment jsdom

import { act, fireEvent, render, screen } from '@testing-library/react';
import type { LibraryCounts } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { loadedAt } from '@/lib/navigation/testing/loadedAt';

import { ShelfChips } from './ShelfLinks';

const route = { pathname: '/u/robin/library/watching' };

vi.mock('next/navigation', () => ({
  usePathname: () => route.pathname,
}));

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    ...rest
  }: Readonly<{ children: ReactNode; href: string }>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const COUNTS: LibraryCounts = {
  all: 9,
  favourites: 1,
  finished: 2,
  stopped: 1,
  watching: 3,
  watchlist: 2,
};

const animate = vi.fn();

beforeEach(() => {
  route.pathname = '/u/robin/library/watching';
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
      return this.getAttribute('href')?.endsWith('finished') ? 200 : 0;
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
    configurable: true,
    get: () => 80,
  });
  HTMLElement.prototype.animate = animate;
});

const chips = (counts: LibraryCounts = COUNTS) => (
  <ShelfChips counts={counts} defaultShelf="watching" username="robin" />
);

/** The chips' names (their counts left out) */
const chipNames = () =>
  screen
    .getAllByRole('link')
    .map((link) => link.textContent?.replace(/\d/g, ''));

const finished = () =>
  screen
    .getAllByRole('link')
    .find((link) => link.getAttribute('href')?.endsWith('finished'));

describe('the phone’s shelf chips', () => {
  it('show a visitor Stopped before Finished, and leave it out at 0', () => {
    const { rerender } = render(chips());
    expect(chipNames()).toEqual([
      'Watching',
      'Watchlist',
      'Stopped',
      'Finished',
      'Favourites',
      'All',
    ]);
    rerender(chips({ ...COUNTS, stopped: 0 }));
    expect(chipNames()).not.toContain('Stopped');
    expect(screen.queryByText('Stopped')).toBeNull();
  });

  // counts from an API without them (the web and the API deploy apart)
  it('leave out the shelves the counts don’t carry', () => {
    render(chips());
    expect(chipNames()).not.toContain('Up to date');
    expect(chipNames()).not.toContain('Snoozed');
  });

  it('show Up to date even at 0, and Snoozed, like Stopped, only above 0', () => {
    const { rerender } = render(
      chips({ ...COUNTS, snoozed: 1, 'up-to-date': 0 }),
    );
    expect(chipNames()).toEqual([
      'Watching',
      'Watchlist',
      'Snoozed',
      'Stopped',
      'Finished',
      'Favourites',
      'All',
    ]);
    expect(screen.getByText('Up to date')).toBeTruthy();
    rerender(chips({ ...COUNTS, snoozed: 0, 'up-to-date': 0 }));
    expect(screen.queryByText('Snoozed')).toBeNull();
  });

  // the shelves still to watch first, then the ones done with
  it('show all eight in order: the open ones, then the done ones', () => {
    render(chips({ ...COUNTS, snoozed: 2, 'up-to-date': 4 }));
    expect(chipNames()).toEqual([
      'Watching',
      'Up to date',
      'Watchlist',
      'Snoozed',
      'Stopped',
      'Finished',
      'Favourites',
      'All',
    ]);
  });

  it('draw the active shelf filled, in place', () => {
    render(chips());
    expect(animate).not.toHaveBeenCalled();
  });

  it('glide the fill from the open shelf to the one pressed', () => {
    const { rerender } = render(chips());
    fireEvent.click(finished() as HTMLElement);
    route.pathname = '/u/robin/library/finished';
    rerender(chips());
    const [frames, options] = animate.mock.calls[0] ?? [];
    expect((frames as Keyframe[])[0]?.transform).toBe(
      'translateX(-200px) scaleX(1)',
    );
    expect(options).toMatchObject({ pseudoElement: '::before' });
  });

  it('put the fill on its shelf after Back or Forward', () => {
    const { rerender } = render(chips());
    route.pathname = '/u/robin/library/finished';
    rerender(chips());
    expect(animate).not.toHaveBeenCalled();
  });

  // a tap elsewhere can navigate before the chips hydrate: they then hydrate
  // on the new shelf over the old one's HTML, and React keeps its attributes
  it('mark the open shelf when they hydrate after a navigation to another', async () => {
    route.pathname = '/u/robin/library/watching';
    const container = document.createElement('div');
    container.innerHTML = renderToString(chips());
    document.body.append(container);
    loadedAt('/u/robin/library/watching', '/u/robin/library/finished');
    route.pathname = '/u/robin/library/finished';
    await act(async () => {
      hydrateRoot(container, chips(), { onRecoverableError: () => undefined });
    });
    const marked = [...container.querySelectorAll('a[aria-current="page"]')];
    expect(marked.map((link) => link.getAttribute('href'))).toEqual([
      '/u/robin/library/finished',
    ]);
    container.remove();
    route.pathname = '/u/robin/library/watching';
  });
});
