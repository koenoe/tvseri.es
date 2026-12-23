import { describe, expect, it } from 'vitest';

import { languageCountry } from './browserCountry';

describe('languageCountry', () => {
  it('reads the country a language names, and none where it names none', () => {
    expect(languageCountry('en-AU')).toBe('AU');
    expect(languageCountry('zh-Hant-TW')).toBe('TW');
    expect(languageCountry('nl')).toBeNull();
    expect(languageCountry('')).toBeNull();
  });
});
