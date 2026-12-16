// @vitest-environment jsdom

import { act, cleanup, render, screen } from '@testing-library/react';
import type { AppWelcomeTile } from '@tvseri.es/schemas';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/image', () => ({
  default: ({ alt, className }: { alt: string; className?: string }) => (
    // biome-ignore lint/performance/noImgElement: test double for next/image
    <img alt={alt} className={className} />
  ),
}));
vi.mock('@/lib/marking/useIntentSeed', () => ({
  default: () => ({ intent: () => undefined }),
}));
vi.mock('../_lib/TilesContext', () => ({
  usePreloadCard: () => () => Promise.resolve(null),
}));

import WelcomeTile from './grid/WelcomeTile';
import OfflineLine from './OfflineLine';
import StepIndicator from './StepIndicator';
import { LaterButton } from './TopBar';

afterEach(cleanup);

const classesOf = (element: Element) =>
  (element.getAttribute('class') ?? '').split(' ');

const tile: AppWelcomeTile = {
  backdropColor: null,
  poster: 'https://image.tmdb.org/t/p/w300/poster.jpg',
  premiere: null,
  seasons: 5,
  seriesId: 1396,
  slug: 'breaking-bad',
  state: null,
  subline: null,
  title: 'Breaking Bad',
};

const renderTile = () =>
  render(
    <WelcomeTile
      mode="watched"
      onOpen={vi.fn()}
      onTap={vi.fn()}
      standing="unpicked"
      state={null}
      tile={tile}
      words={null}
    />,
  );

describe('44px targets, the drawn size unchanged', () => {
  it('Later: the 36px pill reaches 4px more above and below', () => {
    render(<LaterButton onLater={vi.fn()} />);
    const later = screen.getByRole('button', { name: /later/i });
    expect(classesOf(later)).toEqual(
      expect.arrayContaining(['pill-sm', 'after:-inset-y-1']),
    );
  });

  it('a tile’s seasons button: 32px drawn, 6px reach all round', () => {
    renderTile();
    const seasons = screen.getByRole('button', {
      name: /seen up to a season/i,
    });
    expect(classesOf(seasons)).toEqual(
      expect.arrayContaining(['size-8', 'after:-inset-1.5']),
    );
  });
});

describe('the poster’s focus ring', () => {
  it('is not clipped: the poster clips its own art, its frame clips nothing', () => {
    renderTile();
    const poster = screen.getByRole('button', { name: 'Breaking Bad' });
    expect(classesOf(poster)).toContain('overflow-hidden');
    expect(classesOf(poster.parentElement as Element)).not.toContain(
      'overflow-hidden',
    );
  });
});

describe('transitions name the property that moves', () => {
  // Tailwind 4's `scale-*` sets `scale`, not `transform`: a transition on
  // `transform` snaps it
  it('a poster’s hover zoom transitions `scale`', () => {
    const { container } = renderTile();
    const art = container.querySelector('img') as Element;
    expect(classesOf(art)).toEqual(
      expect.arrayContaining([
        'transition-[filter,scale]',
        'group-hover:scale-[1.02]',
      ]),
    );
  });

  it('the step indicator’s current mark transitions `scale`', () => {
    render(<StepIndicator index={1} label="Step 2 of 5" total={5} />);
    const marks = screen.getByRole('img').querySelectorAll('span span');
    const current = marks[1] as Element;
    expect(classesOf(current)).toEqual(
      expect.arrayContaining([
        'transition-[scale,background-color]',
        'scale-x-125',
      ]),
    );
  });
});

describe('the offline banner', () => {
  const setOnline = (online: boolean) => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: online,
    });
    act(() => {
      window.dispatchEvent(new Event(online ? 'online' : 'offline'));
    });
  };

  afterEach(() => setOnline(true));

  it('says so above the step, one status region that stays mounted and is out of sight while online', () => {
    render(<OfflineLine hidden={false} text="You’re offline." />);
    const status = screen.getByRole('status');
    expect(status.textContent).toBe('');
    expect(classesOf(status)).toContain('sr-only');

    setOnline(false);
    expect(screen.getByRole('status')).toBe(status);
    expect(status.textContent).toBe('You’re offline.');
    expect(classesOf(status)).not.toContain('sr-only');
  });

  it('stays silent on the opening', () => {
    render(<OfflineLine hidden text="You’re offline." />);
    setOnline(false);
    expect(screen.getByRole('status').textContent).toBe('');
  });
});
