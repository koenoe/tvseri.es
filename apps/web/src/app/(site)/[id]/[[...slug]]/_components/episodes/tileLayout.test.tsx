// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { record, view } from '@/lib/series/episodes/testData';
import { SEASON_ONE, Wall } from './testWall';

vi.mock('../picker/DialogHosts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../picker/DialogHosts')>()),
  preloadUpTo: () => undefined,
}));
vi.mock('./Still', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./Still')>()),
  default: () => null,
}));

// E01–E04 watched (one stack), E05 skipped, E06 Next up, E07 and E09–E12
// open, E08 watched on its own
const marks = view({
  seasons: SEASON_ONE,
  skipped: ['S01E05'],
  watched: {
    S01E01: record(1),
    S01E02: record(2),
    S01E03: record(3),
    S01E04: record(4),
    S01E08: record(8),
  },
});

const has = (element: Element | null | undefined, token: string) =>
  element?.classList.contains(token) ?? false;

function wall() {
  const { container } = render(<Wall marks={marks} />);
  const tile = (code: string) =>
    container.querySelector(`[data-episode-tile="${code}"]`);
  return {
    focus: container.querySelector('[data-focus-layout]'),
    stack: container.querySelector('[data-stack-episodes]'),
    tile,
    watchedGroup: container.querySelector('[data-wall-group="watched"]'),
  };
}

describe('the wall’s tiles', () => {
  // Bug: the open part and the watched group were one grid, so a lone
  // watched tile backfilled the cell beside a 2 x 2 Focus (E3 beside Focus,
  // E4 under "2 watched"). They are two grids now.
  it('keep every watched tile in the watched group, apart from Focus and the open tiles', () => {
    const { focus, stack, tile, watchedGroup } = wall();
    expect(watchedGroup).not.toBeNull();
    expect(watchedGroup?.contains(tile('S01E08'))).toBe(true);
    expect(watchedGroup?.contains(stack)).toBe(true);
    for (const open of [focus, tile('S01E07'), tile('S01E09')]) {
      expect(open).not.toBeNull();
      expect(watchedGroup?.contains(open)).toBe(false);
    }
  });

  it('carry Next up’s pill on the still, a fixed height on a phone, so the next episode’s pill lands in the same spot', () => {
    const { focus } = wall();
    const still = focus?.firstElementChild;
    expect(focus?.getAttribute('data-episode-tile')).toBe('S01E06');
    expect(
      still?.querySelector('button[aria-label^="Mark S01E06 watched"]'),
    ).not.toBeNull();
    expect(has(still, 'h-49') && has(still, 'flex-none')).toBe(true);
  });
});
