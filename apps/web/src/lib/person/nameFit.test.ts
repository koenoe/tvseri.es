import { describe, expect, it } from 'vitest';

import { nameFit, nameFitEm } from './nameFit';

describe('nameFit', () => {
  it('leaves a name of short words at the display size', () => {
    expect(nameFit('Jon Hamm')).toBeUndefined();
    expect(nameFit('Rhea Seehorn')).toBeUndefined();
  });

  it('fits the longest word to the column', () => {
    expect(nameFit('David Attenborough')).toEqual({
      fontSize: 'min(var(--t-display-size), calc(100cqw / 7.32))',
      lineHeight: 1.15,
    });
  });

  it('counts the parts of a hyphenated name on their own', () => {
    expect(nameFit('Anya Taylor-Joy')).toBeUndefined();
  });
});

describe('nameFitEm', () => {
  it('is the longest word’s width in em, only when it is too wide', () => {
    expect(nameFitEm('Jon Hamm')).toBeNull();
    expect(nameFitEm('David Attenborough')).toBe(7.32);
  });
});
