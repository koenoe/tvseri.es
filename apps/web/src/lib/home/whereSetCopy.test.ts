import { describe, expect, it } from 'vitest';

import { setIn, setInLabel } from './whereSetCopy';

describe('whereSetCopy', () => {
  it('words the chip and the link name', () => {
    expect(setIn('Baltimore')).toBe('Set in Baltimore');
    expect(setInLabel('The Wire', 'Baltimore')).toBe(
      'The Wire, set in Baltimore',
    );
  });
});
