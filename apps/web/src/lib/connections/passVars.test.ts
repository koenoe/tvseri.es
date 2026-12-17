import { describe, expect, it } from 'vitest';

import { passVars } from './passVars';

describe('passVars', () => {
  it('hands a pass’s colours to CSS, its glows as percentages', () => {
    expect(
      passVars({ brand: '#e50914', ground: '#2a0a0c', lit: 0.46, lit2: 0.16 }),
    ).toEqual({
      '--pass-brand': '#e50914',
      '--pass-ground': '#2a0a0c',
      '--pass-lit': '46%',
      '--pass-lit2': '16%',
    });
  });

  it('keeps the half steps the cap takes', () => {
    expect(
      passVars({
        brand: '#000000',
        ground: '#000000',
        lit: 0.215,
        lit2: 0.005,
      }),
    ).toMatchObject({ '--pass-lit': '21.5%', '--pass-lit2': '0.5%' });
  });
});
