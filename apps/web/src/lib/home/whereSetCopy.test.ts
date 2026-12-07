import { describe, expect, it } from 'vitest';

import { nextSetIn, previousSetIn, setIn, setInLabel } from './whereSetCopy';

describe('whereSetCopy', () => {
  it('words the chip and the link name', () => {
    expect(setIn('Baltimore')).toBe('Set in Baltimore');
    expect(setInLabel('The Wire', 'Baltimore')).toBe(
      'The Wire, set in Baltimore',
    );
  });
});

describe('the tile’s arrows', () => {
  it('name the place they step through', () => {
    expect(previousSetIn('Tokyo')).toBe('Previous series set in Tokyo');
    expect(nextSetIn('Tokyo')).toBe('Next series set in Tokyo');
  });
});
