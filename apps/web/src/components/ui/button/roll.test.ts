import { describe, expect, it } from 'vitest';

import { buttonStyles } from './buttonStyles';
import { ROLL_STEADY } from './roll';

describe('Roll again while a roll runs', () => {
  // it ignores presses then, but the owner wants no dimming or flicker
  it('keeps the outline pill’s look and cursor', () => {
    const list = buttonStyles({
      className: ROLL_STEADY,
      size: 'sm',
      variant: 'outline',
    }).split(' ');
    expect(list).not.toContain('aria-disabled:opacity-30');
    expect(list).not.toContain('aria-disabled:cursor-default');
    expect(list).toContain('aria-disabled:opacity-100');
    expect(list).toContain('aria-disabled:cursor-pointer');
  });
});
