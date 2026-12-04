import { describe, expect, it } from 'vitest';

import { sentenceCase } from './sentenceCase';

describe('sentenceCase', () => {
  it('keeps only the first letter capital', () => {
    expect(sentenceCase('Director, Executive Producer')).toBe(
      'Director, executive producer',
    );
    expect(sentenceCase('actor')).toBe('Actor');
    expect(sentenceCase('')).toBe('');
  });
});
