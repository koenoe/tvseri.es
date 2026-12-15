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

vi.mock('../../_lib/useSeriesCard', () => ({
  preloadSeriesCard: () => Promise.resolve(null),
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
        state={null}
        tile={baseTile({ seasons: 5 })}
      />,
    );
    expect(
      screen.getByRole('button', { name: /seen up to a season/i }),
    ).toBeTruthy();
  });

  it('hides the seasons button for a single-season show', () => {
    render(
      <WelcomeTile
        mode="watched"
        onOpen={vi.fn()}
        onTap={vi.fn()}
        state={null}
        tile={baseTile({ seasons: 1, title: 'Chernobyl' })}
      />,
    );
    expect(
      screen.queryByRole('button', { name: /seen up to a season/i }),
    ).toBeNull();
  });

  it('hides the seasons button for an unaired premiere', () => {
    render(
      <WelcomeTile
        mode="watched"
        onOpen={vi.fn()}
        onTap={vi.fn()}
        state={null}
        tile={baseTile({ premiere: 'Dec 18', seasons: null })}
      />,
    );
    expect(
      screen.queryByRole('button', { name: /seen up to a season/i }),
    ).toBeNull();
  });
});
