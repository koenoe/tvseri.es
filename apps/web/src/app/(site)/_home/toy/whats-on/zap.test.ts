// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { zap } from './zap';

function screen(reduced: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      addEventListener: () => undefined,
      matches: reduced && query.includes('reduce'),
      removeEventListener: () => undefined,
    })),
  );
  const el = document.createElement('span');
  const animate = vi.fn(() => ({}) as Animation);
  el.animate = animate;
  return { animate, el };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('zap', () => {
  it('flashes the static between channels', () => {
    const { animate, el } = screen(false);
    zap(el);
    expect(animate).toHaveBeenCalledTimes(1);
  });

  it('skips the flash when the reader asked for reduced motion', () => {
    const { animate, el } = screen(true);
    zap(el);
    expect(animate).not.toHaveBeenCalled();
  });
});
