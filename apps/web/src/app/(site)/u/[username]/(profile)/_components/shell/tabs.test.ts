import { describe, expect, it } from 'vitest';

import { iconSlide, tabParts } from './tabs';

describe('a phone tab’s icon slides to its place in the reflowed row', () => {
  it('starts where it was drawn, at its old size, and settles in place', () => {
    // the open tab's 18px icon at 12px in, now a 20px icon in a 46px tab
    const frames = iconSlide({ left: 12, width: 18 }, { left: 125, width: 20 });
    expect(frames).toEqual([
      {
        transform: 'translateX(-113px) scale(0.9)',
        transformOrigin: 'left center',
      },
      { transform: 'none', transformOrigin: 'left center' },
    ]);
  });

  it('only moves an icon that keeps its size', () => {
    const [from] = iconSlide({ left: 60, width: 20 }, { left: 40, width: 20 });
    expect(from?.transform).toBe('translateX(20px) scale(1)');
  });
});

describe('a phone’s six tabs share the bar, never scrolling', () => {
  const open = tabParts(true);
  const shut = tabParts(false);
  const names = (classes: string) => classes.split(' ');

  it('names the open tab in full; the others are icons, each keeping its name for assistive tech', () => {
    expect(names(shut.label)).toContain('max-md:sr-only');
    expect(names(open.label)).not.toContain('max-md:sr-only');
    // a label too long for a narrow screen ends in its own ellipsis
    expect(names(open.label)).toContain('max-md:truncate');
  });

  it('lets the open tab take only the room five shut tabs leave at their 40px floor', () => {
    expect(names(shut.tab)).toContain('max-md:min-w-10');
    expect(names(open.tab)).toContain('max-md:max-w-[calc(100cqw-200px)]');
  });
});
