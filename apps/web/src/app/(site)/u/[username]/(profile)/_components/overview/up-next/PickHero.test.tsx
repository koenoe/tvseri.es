// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import type { HeroPick } from './loadUpNext';
import PickHero from './PickHero';

afterEach(cleanup);

const pick = (episodes: number): HeroPick => ({
  code: 'S01E01',
  episodes,
  episodeTitle: 'Pilot',
  facts: [],
  seriesId: 1,
  slug: 'a-series',
  title: 'A Series',
});

describe('PickHero', () => {
  it('counts one episode as one, and groups a long run', () => {
    render(<PickHero pick={pick(1)} />);
    expect(screen.getByText('1 episode')).toBeTruthy();
    cleanup();
    render(<PickHero pick={pick(1155)} />);
    expect(screen.getByText('1,155 episodes')).toBeTruthy();
  });
});
