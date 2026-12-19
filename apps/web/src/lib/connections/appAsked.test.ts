import { describe, expect, it } from 'vitest';

import { appAsked } from '@/lib/connections/appAsked';

describe('appAsked: `?app=` opens that card (a History tag’s link)', () => {
  it('takes a connectable service or Plex', () => {
    expect(appAsked('netflix')).toBe('netflix');
    expect(appAsked('bbc')).toBe('bbc');
    expect(appAsked('plex')).toBe('plex');
    expect(appAsked(['prime', 'plex'])).toBe('prime');
  });

  it('ignores anything else', () => {
    expect(appAsked('hulu')).toBeNull();
    expect(appAsked('')).toBeNull();
    expect(appAsked(undefined)).toBeNull();
  });
});
