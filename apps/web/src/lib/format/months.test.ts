import { describe, expect, it } from 'vitest';

import { monthName } from './months';

describe('monthName', () => {
  it('names the month of a day', () => {
    expect(monthName('2026-11-11')).toBe('November');
    expect(monthName('2027-01-01')).toBe('January');
  });

  it('names a month', () => {
    expect(monthName('2026-12')).toBe('December');
  });
});
