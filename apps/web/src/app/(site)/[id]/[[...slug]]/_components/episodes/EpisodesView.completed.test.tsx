// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { record, view } from '@/lib/series/episodes/testData';
import { SEASON_ONE, Wall } from './testWall';

// focus on the season line loads "I'm up to…" (a chunk of its own)
vi.mock('../picker/DialogHosts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../picker/DialogHosts')>()),
  preloadUpTo: () => undefined,
}));
vi.mock('./Still', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./Still')>()),
  default: () => null,
}));

const watchedUpTo = (last: number) =>
  Object.fromEntries(
    Array.from({ length: last }, (_, index) => [
      `S01E${String(index + 1).padStart(2, '0')}`,
      record(index + 1),
    ]),
  );
// E01–E11 watched, E12 Next up: its mark completes the season
const nearly = view({ seasons: SEASON_ONE, watched: watchedUpTo(11) });
const complete = view({ seasons: SEASON_ONE, watched: watchedUpTo(12) });

const SWEEP = '[role="group"] i[style*="--sheen-ms"]';

/** Inside an inert part (jsdom keeps `inert` as the attribute or the property) */
const takesNoPress = (element: Element | null): boolean =>
  element instanceof HTMLElement &&
  (element.inert === true ||
    element.hasAttribute('inert') ||
    takesNoPress(element.parentElement));

describe('a season completes', () => {
  it('by the viewer’s own mark here: one light sweeps the season line', () => {
    const { container, rerender } = render(<Wall marks={nearly} />);
    expect(container.querySelector(SWEEP)).toBeNull();
    rerender(<Wall completed={1} marks={complete} />);
    expect(container.querySelectorAll(SWEEP)).toHaveLength(1);
  });

  it('any other way (a seed, Undo, opening it complete) sweeps nothing', () => {
    const { container, rerender } = render(<Wall marks={nearly} />);
    rerender(<Wall marks={complete} />);
    expect(container.querySelector(SWEEP)).toBeNull();
  });

  // Its tiles fold into the watched stacks: focus left on the eye just
  // pressed would fall to the page
  it('the open part folds away: focus moves to the season line, and it takes no press until an Undo', () => {
    const { container, rerender } = render(<Wall marks={nearly} />);
    const eyeOf = () =>
      container.querySelector<HTMLElement>(
        '[data-episode-tile="S01E12"] button[aria-pressed]',
      );
    const eye = eyeOf();
    eye?.focus();
    expect(document.activeElement).toBe(eye);
    rerender(<Wall completed={1} marks={complete} />);
    const line = container.querySelector('[data-season-header] [role="group"]');
    expect(line).not.toBeNull();
    expect(document.activeElement).toBe(line);
    expect(takesNoPress(eye)).toBe(true);
    rerender(<Wall marks={nearly} />);
    expect(eyeOf()?.isConnected).toBe(true);
    expect(takesNoPress(eyeOf())).toBe(false);
  });
});
