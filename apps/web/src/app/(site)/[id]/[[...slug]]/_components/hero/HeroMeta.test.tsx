// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import HeroMeta from './HeroMeta';

const series = (names: ReadonlyArray<string>) => ({
  genres: names.map((name, index) => ({ id: 9000 + index, name, slug: '' })),
  numberOfSeasons: 5,
  releaseYear: '2008–2013',
  seasons: [],
  status: 'Ended' as const,
});

describe('HeroMeta', () => {
  // At 390 the age rating and logo left "Dra…" beside the year and seasons
  it('gives the genres a line of their own on phones, after the rating', () => {
    render(<HeroMeta series={series(['Drama', 'Crime'])} />);
    const genres = screen.getByTitle('Drama, Crime').parentElement;
    expect(genres?.className).toContain('max-md:order-last');
    expect(genres?.className).toContain('max-md:basis-full');
    expect(genres?.parentElement?.className).toContain('max-md:flex-wrap');
  });

  it('names two genres on that line, every genre from md', () => {
    render(
      <HeroMeta
        series={series(['Animation', 'Action & Adventure', 'Sci-Fi', 'Family'])}
      />,
    );
    const third = screen.getByText(/Sci-Fi/).closest('[data-genre]');
    expect(third?.className).toContain('max-md:hidden');
    const second = screen
      .getByText(/Action & Adventure/)
      .closest('[data-genre]');
    expect(second?.className ?? '').not.toContain('max-md:hidden');
  });
});
