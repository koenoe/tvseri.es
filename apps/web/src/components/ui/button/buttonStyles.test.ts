import { describe, expect, it } from 'vitest';

import { buttonStyles } from './buttonStyles';

const classes = (value: string) => value.split(' ');

describe('buttonStyles', () => {
  // callers tint a variant per place; their class must not lose to it. The
  // look at rest is a utility (controls.css), which every class sorts after;
  // the states are classes, which cn() still merges
  it('lets className win over a variant class', () => {
    const list = classes(
      buttonStyles({ className: 'hover:border-cyan', variant: 'glass' }),
    );
    expect(list).toContain('pill-glass');
    expect(list).toContain('hover:border-cyan');
    expect(list).not.toContain('hover:border-white/50');
  });
});
