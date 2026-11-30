// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { record, view } from './testData';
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
  };
}

/** On a phone the row is two columns: the picture spans both rows, the text and the action stack beside it. */
const actionUnderText = (row: Element | null) =>
  has(row, 'max-md:grid') &&
  has(row, 'max-md:grid-cols-[auto_minmax(0,1fr)]') &&
  has(row?.firstElementChild, 'max-md:row-span-2');

describe('the wall’s tiles', () => {
  // Beside the fanned stills (or the still) and the Show / Skipped pill the
  // text had ~50px on a phone ("E01–…" / "4" / "episodes")
  it('put a stack’s Show and a skipped tile’s pill under the text on a phone; a watched tile keeps its eye at the end', () => {
    const { stack, tile } = wall();
    expect(actionUnderText(stack)).toBe(true);
    expect(actionUnderText(tile('S01E05'))).toBe(true);
    expect(tile('S01E08')).not.toBeNull();
    expect(actionUnderText(tile('S01E08'))).toBe(false);
  });

  // From md a tile has a fixed height: a two-line overview once left its text
  // 5px from the bottom edge, and a short synopsis a hole under Next up's
  it('give way with the still, never the text’s padding: the still takes the height the text leaves', () => {
    const { focus, tile } = wall();
    for (const [frame, room] of [
      [tile('S01E07'), 'md:min-h-40'],
      [focus, 'md:min-h-59'],
    ] as const) {
      const [still, body] = [...(frame?.children ?? [])];
      expect(has(still, 'md:flex-1') && has(still, 'md:min-h-0')).toBe(true);
      expect(has(body, 'flex-none') && has(body, room)).toBe(true);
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
