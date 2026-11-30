import { describe, expect, it } from 'vitest';

import { COMPACT_IDENTITY_CLASS, FULL_IDENTITY_CLASS } from './subpage';

const hiding = (classes: string) =>
  classes.split(' ').filter((name) => /(^|:)hidden$/.test(name));

describe('the identity on a phone', () => {
  it('a sub-page shows the compact identity instead of the full one', () => {
    expect(COMPACT_IDENTITY_CLASS.split(' ')).toContain(
      'max-lg:profile-subpage:flex',
    );
    // hidden only on a phone's sub-page: the overview keeps it at every width
    expect(hiding(FULL_IDENTITY_CLASS)).toEqual([
      'max-lg:profile-subpage:hidden',
    ]);
  });

  it('the compact identity stays hidden everywhere else', () => {
    expect(hiding(COMPACT_IDENTITY_CLASS)).toEqual(['hidden']);
  });
});
