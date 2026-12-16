// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import type { AppWelcomeTile } from '@tvseri.es/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/image', () => ({
  default: ({ alt, src }: { alt: string; src: string }) => (
    // biome-ignore lint/performance/noImgElement: test double for next/image
    <img alt={alt} src={src} />
  ),
}));

const { intent, preloadCard } = vi.hoisted(() => ({
  intent: vi.fn(),
  preloadCard: vi.fn(() => Promise.resolve(null)),
}));

vi.mock('@/lib/marking/useIntentSeed', () => ({
  default: () => ({ intent }),
}));

vi.mock('../../_lib/TilesContext', () => ({
  usePreloadCard: () => preloadCard,
}));

import { HOVER_INTENT_MS } from '@/lib/navigation/useHoverIntent';

import WelcomeTile from './WelcomeTile';

const baseTile = (overrides: Partial<AppWelcomeTile> = {}): AppWelcomeTile => ({
  backdropColor: '#122026',
  poster: 'https://image.tmdb.org/t/p/w300/poster.jpg',
  premiere: null,
  seasons: 5,
  seriesId: 1396,
  slug: 'breaking-bad',
  state: null,
  subline: 'Netflix',
  title: 'Breaking Bad',
  ...overrides,
});

afterEach(cleanup);

describe('WelcomeTile seasons picker button on Watched', () => {
  it('shows the seasons button for a multi-season show', () => {
    render(
      <WelcomeTile
        mode="watched"
        onOpen={vi.fn()}
        onTap={vi.fn()}
        standing="unpicked"
        state={null}
        tile={baseTile({ seasons: 5 })}
        words={null}
      />,
    );
    expect(
      screen.getByRole('button', { name: /seen up to a season/i }),
    ).toBeTruthy();
  });

  it('shows the seasons button for a single-season show so users can still open the modal', () => {
    render(
      <WelcomeTile
        mode="watched"
        onOpen={vi.fn()}
        onTap={vi.fn()}
        standing="unpicked"
        state={null}
        tile={baseTile({ seasons: 1, title: 'Chernobyl' })}
        words={null}
      />,
    );
    expect(
      screen.getByRole('button', { name: /seen up to a season/i }),
    ).toBeTruthy();
  });

  it('hides the seasons button for an unaired premiere', () => {
    render(
      <WelcomeTile
        mode="watched"
        onOpen={vi.fn()}
        onTap={vi.fn()}
        standing="unpicked"
        state={null}
        tile={baseTile({ premiere: 'Dec 18', seasons: null })}
        words={null}
      />,
    );
    expect(
      screen.queryByRole('button', { name: /seen up to a season/i }),
    ).toBeNull();
  });
});

describe('WelcomeTile Watched state labels', () => {
  it('labels up-to-date as Up to date rather than Watching', () => {
    render(
      <WelcomeTile
        mode="watched"
        onOpen={vi.fn()}
        onTap={vi.fn()}
        standing="ticked"
        state={{ kind: 'up-to-date', label: 'Up to date' }}
        tile={baseTile()}
        words="label"
      />,
    );
    expect(screen.getByText('Up to date')).toBeTruthy();
    expect(screen.queryByText(/Watching ·/)).toBeNull();
  });

  // Owner decision 16 Dec: a season stop picked here lands on Watching
  it('labels a season stop picked on Watched as counting on Watching, without the ✓', () => {
    const { container } = render(
      <WelcomeTile
        mode="watched"
        onOpen={vi.fn()}
        onTap={vi.fn()}
        standing="held"
        state={{ kind: 'watching', label: 'Up to S2' }}
        tile={baseTile()}
        words="countsOnWatching"
      />,
    );
    expect(screen.getByText('Up to S2 · Watching')).toBeTruthy();
    expect(container.querySelectorAll('[data-welcome-check]').length).toBe(0);
  });

  it('labels a show held on Watching with the Watching prefix and hides the seasons button', () => {
    render(
      <WelcomeTile
        mode="watched"
        onOpen={vi.fn()}
        onTap={vi.fn()}
        standing="held"
        state={{ kind: 'watching', label: 'Up to S02E10' }}
        tile={baseTile({ seriesId: 1396 })}
        words="onWatching"
      />,
    );
    expect(screen.getByText('Watching · Up to S02E10')).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /seen up to a season/i }),
    ).toBeNull();
  });
});

/** The ✓ is the step's count: a series held for the other step shows its words, never the ✓ */
describe('WelcomeTile ✓ follows its standing on the step', () => {
  const checks = (container: HTMLElement) =>
    container.querySelectorAll('[data-welcome-check]').length;

  it('ticks a series counted on this step', () => {
    const { container } = render(
      <WelcomeTile
        mode="watching"
        onOpen={vi.fn()}
        onTap={vi.fn()}
        standing="ticked"
        state={{ kind: 'watching', label: 'Up to S02E03' }}
        tile={baseTile()}
        words="label"
      />,
    );
    expect(checks(container)).toBe(1);
    expect(screen.getByText('Up to S02E03')).toBeTruthy();
  });

  it('shows a finished series on Watching as on Watched, without the ✓', () => {
    const { container } = render(
      <WelcomeTile
        mode="watching"
        onOpen={vi.fn()}
        onTap={vi.fn()}
        standing="held"
        state={{ kind: 'finished', label: 'Seen it all' }}
        tile={baseTile()}
        words="onWatched"
      />,
    );
    expect(checks(container)).toBe(0);
    expect(screen.getByText('Watched · Seen it all')).toBeTruthy();
  });

  it('shows a series held on Watching without the ✓ on Watched', () => {
    const { container } = render(
      <WelcomeTile
        mode="watched"
        onOpen={vi.fn()}
        onTap={vi.fn()}
        standing="held"
        state={{ kind: 'watching', label: 'Up to S02E10' }}
        tile={baseTile()}
        words="onWatching"
      />,
    );
    expect(checks(container)).toBe(0);
  });
});

/**
 * Each preload is a series read and a card read: a pointer crossing the
 * grid on its way elsewhere asks for neither, one resting on a poster asks
 * once
 */
describe('WelcomeTile preloads on intent, not on a pass', () => {
  const tile = () =>
    render(
      <WelcomeTile
        mode="watched"
        onOpen={vi.fn()}
        onTap={vi.fn()}
        standing="unpicked"
        state={null}
        tile={baseTile()}
        words={null}
      />,
    );
  const poster = () => screen.getByRole('button', { name: 'Breaking Bad' });

  beforeEach(() => {
    vi.useFakeTimers();
    intent.mockClear();
    preloadCard.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('asks for nothing when the pointer passes over', () => {
    tile();
    fireEvent.pointerEnter(poster(), { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(HOVER_INTENT_MS - 30));
    fireEvent.pointerLeave(poster(), { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(HOVER_INTENT_MS * 2));
    expect(preloadCard).not.toHaveBeenCalled();
    expect(intent).not.toHaveBeenCalled();
  });

  it('preloads once when the pointer rests on the poster', () => {
    tile();
    fireEvent.pointerEnter(poster(), { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(HOVER_INTENT_MS));
    expect(preloadCard).toHaveBeenCalledTimes(1);
    expect(preloadCard).toHaveBeenCalledWith(1396);
    expect(intent).toHaveBeenCalledTimes(1);
  });

  it('asks for nothing on a touch: the tap reads what it needs', () => {
    tile();
    fireEvent.pointerEnter(poster(), { pointerType: 'touch' });
    act(() => vi.advanceTimersByTime(HOVER_INTENT_MS * 2));
    expect(preloadCard).not.toHaveBeenCalled();
  });
});
