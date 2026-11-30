import { describe, expect, it, vi } from 'vitest';

import { REDUCED_MOTION } from './breakpoints';
import scrollBehavior from './scrollBehavior';
import { matchesNow } from './useMediaQuery';

vi.mock('./useMediaQuery', () => ({ matchesNow: vi.fn() }));

const reduced = (on: boolean) =>
  vi
    .mocked(matchesNow)
    .mockImplementation((query) => on && query === REDUCED_MOTION);

describe('scrollBehavior', () => {
  it('scrolls smoothly by default', () => {
    reduced(false);
    expect(scrollBehavior()).toBe('smooth');
  });

  // a row's arrows paged smoothly whatever the reader asked for (7c6092f40)
  it('jumps when the reader asked for reduced motion', () => {
    reduced(true);
    expect(scrollBehavior()).toBe('instant');
  });
});
