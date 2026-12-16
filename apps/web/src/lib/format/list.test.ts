import { describe, expect, it } from 'vitest';

import { andList, orList } from './list';

describe('andList', () => {
  it('words a list the British way, with no serial comma', () => {
    expect(andList([])).toBe('');
    expect(andList(['Netflix'])).toBe('Netflix');
    expect(andList(['Netflix', 'Hulu'])).toBe('Netflix and Hulu');
    expect(andList(['Netflix', 'Hulu', 'Max'])).toBe('Netflix, Hulu and Max');
  });

  it('words a choice the same way', () => {
    expect(orList([])).toBe('');
    expect(orList(['May'])).toBe('May');
    expect(orList(['May', 'June'])).toBe('May or June');
    expect(orList(['May', 'June', 'July'])).toBe('May, June or July');
  });
});
