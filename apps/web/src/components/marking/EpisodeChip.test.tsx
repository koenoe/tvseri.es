// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { ChipState } from '@/lib/marking/history/chips';
import EpisodeChip from './EpisodeChip';
import type { ChipOverlay } from './MarkChip';

const draw = (state: ChipState, overlay?: ChipOverlay) => {
  const onClick = vi.fn();
  render(
    <EpisodeChip
      aria-label="S02E05"
      chip={{ ref: { episodeNumber: 5, seasonNumber: 2 }, state }}
      onClick={onClick}
      overlay={overlay}
    />,
  );
  return { chip: screen.getByRole('button', { name: 'S02E05' }), onClick };
};

describe('EpisodeChip', () => {
  it('reads "E05" and takes a click', () => {
    const { chip, onClick } = draw('');
    expect(chip.textContent).toBe('E05');
    fireEvent.click(chip);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('an episode not aired yet is disabled and ignores a click', () => {
    const { chip, onClick } = draw('na');
    expect(chip.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(chip);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('an episode not aired yet is no tab stop; an aired one keeps its own', () => {
    expect(draw('na').chip.getAttribute('tabindex')).toBe('-1');
    cleanup();
    expect(draw('').chip.hasAttribute('tabindex')).toBe(false);
  });

  it.each([
    ['sk', undefined, true],
    ['w', 'struck', true],
    ['w', undefined, false],
    ['', 'unrun', false],
  ] as const)('state %s under %s: struck %s', (state, overlay, struck) => {
    const { chip } = draw(state, overlay);
    expect(chip.querySelector('.line-through') !== null).toBe(struck);
  });
});
