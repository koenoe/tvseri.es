// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import type { NoDateYetItem, ReturnEstimate } from '@tvseri.es/schemas';
import { afterEach, describe, expect, it } from 'vitest';

import NoDateTile from './NoDateTile';

afterEach(cleanup);

const APPRENTICE: ReturnEstimate = {
  basis: { kind: 'month', months: [1, 2], since: 2022 },
  centre: '2027-01',
  confidence: 'high',
  late: false,
  window: { from: '2027-01', to: '2027-01' },
};

const show = (extra: Partial<NoDateYetItem>): NoDateYetItem => ({
  estimate: null,
  lastAired: '2026-04-02',
  nextSeason: 21,
  posterImage: '',
  seriesId: 1,
  slug: 'the-apprentice',
  state: 'renewed',
  title: 'The Apprentice',
  ...extra,
});

describe('NoDateTile', () => {
  it('says when it is probably back on line 2; its link’s name starts with the words it shows, then its confidence', () => {
    const { container } = render(
      <NoDateTile item={show({ estimate: APPRENTICE })} />,
    );

    const link = screen.getByRole('link', {
      name: 'The Apprentice. S21 · probably Jan 2027, high confidence. Last aired Apr 2026.',
    });
    expect(link.textContent).toContain('S21 · probably Jan 2027');
    expect(link.textContent).toContain('Last aired Apr 2026');
    // the meter is a picture of the confidence: three steps, all lit
    const meter = container.querySelector('[aria-hidden="true"] > i')
      ?.parentElement as HTMLElement;
    expect(meter.querySelectorAll('[data-lit]')).toHaveLength(3);
  });

  it('a late one says so, without a new guess', () => {
    render(
      <NoDateTile
        item={show({
          estimate: { ...APPRENTICE, confidence: 'low', late: true },
          lastAired: '2026-01-11',
          nextSeason: 3,
          title: 'Landman',
        })}
      />,
    );

    expect(
      screen.getByRole('link', {
        name: 'Landman. S03 · later than usual, low confidence. Last aired Jan 2026.',
      }).textContent,
    ).toContain('S03 · later than usual');
  });

  it('the rest of a split season is what comes, with no guess', () => {
    render(<NoDateTile item={show({ nextSeason: 2, resumes: true })} />);
    expect(screen.getByRole('link').textContent).toContain(
      'Rest of S02 to come',
    );
  });

  it('without an estimate keeps what TMDB gives: the renewal or the listed season', () => {
    render(<NoDateTile item={show({ estimate: null, nextSeason: 5 })} />);
    expect(screen.getByRole('link').textContent).toContain('Renewed for S05');
    expect(screen.getByRole('link').getAttribute('aria-label')).toBeNull();

    cleanup();
    render(<NoDateTile item={show({ listedEpisodes: 8, nextSeason: 2 })} />);
    expect(screen.getByRole('link').textContent).toContain(
      'S02 · 8 episodes listed',
    );
  });
});
