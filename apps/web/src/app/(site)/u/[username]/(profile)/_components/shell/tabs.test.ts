import { describe, expect, it } from 'vitest';

import { iconSlide } from './tabs';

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
