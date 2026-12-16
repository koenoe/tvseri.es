// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import type { AppWelcomeTile } from '@tvseri.es/schemas';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/image', () => ({
  default: ({ alt, src }: { alt: string; src: string }) => (
    // biome-ignore lint/performance/noImgElement: test double for next/image
    <img alt={alt} src={src} />
  ),
}));

vi.mock('@/lib/marking/useIntentSeed', () => ({
  default: () => ({ intent: () => undefined }),
}));

vi.mock('../../_lib/TilesContext', () => ({
  usePreloadCard: () => () => Promise.resolve(null),
}));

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
      />,
    );
    expect(screen.getByText('Up to date')).toBeTruthy();
    expect(screen.queryByText(/Watching ·/)).toBeNull();
  });

  it('labels a Watched season stop without Watching prefix when not held on Watching', () => {
    render(
      <WelcomeTile
        mode="watched"
        onOpen={vi.fn()}
        onTap={vi.fn()}
        standing="ticked"
        state={{ kind: 'watching', label: 'Up to S02E10' }}
        tile={baseTile()}
      />,
    );
    expect(screen.getByText('Up to S02E10')).toBeTruthy();
    expect(screen.queryByText(/Watching ·/)).toBeNull();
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
      />,
    );
    expect(checks(container)).toBe(0);
  });
});
