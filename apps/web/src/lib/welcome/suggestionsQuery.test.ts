import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { WelcomeSuggestionsQuerySchema } from './suggestionsQuery';

describe('WelcomeSuggestionsQuerySchema', () => {
  it('accepts a valid list query and defaults page to 1', () => {
    const parsed = v.safeParse(WelcomeSuggestionsQuerySchema, {
      list: 'watching',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success && 'list' in parsed.output) {
      expect(parsed.output).toEqual({ list: 'watching', page: 1 });
    }
  });

  it('accepts on-your-services and bounded page numbers', () => {
    const parsed = v.safeParse(WelcomeSuggestionsQuerySchema, {
      list: 'on-your-services',
      page: '20',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success && 'list' in parsed.output) {
      expect(parsed.output).toEqual({ list: 'on-your-services', page: 20 });
    }
  });

  it('trims search queries and accepts optional step', () => {
    const parsed = v.safeParse(WelcomeSuggestionsQuerySchema, {
      q: '  The Bear  ',
      step: 'watching',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success && 'q' in parsed.output) {
      expect(parsed.output).toEqual({ q: 'The Bear', step: 'watching' });
    }
  });

  it.each([
    { list: 'watching', page: '0' },
    { list: 'watching', page: '21' },
    { list: 'watching', page: '1.5' },
    { list: 'invalid' },
    { q: '   ' },
    { q: 'a'.repeat(101) },
    { q: 'bear', step: 'services' },
    { list: 'watching', q: 'bear' },
  ])('rejects invalid input %j', (input) => {
    expect(v.safeParse(WelcomeSuggestionsQuerySchema, input).success).toBe(
      false,
    );
  });
});
