// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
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
    const one = render(<PickHero pick={pick(1)} />);
    expect(one.container.textContent).toContain('Not started · 1 episode');
    expect(one.container.textContent).not.toContain('1 episodes');
    cleanup();
    const many = render(<PickHero pick={pick(1155)} />);
    expect(many.container.textContent).toContain(
      'Not started · 1,155 episodes',
    );
  });
});
