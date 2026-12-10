import { describe, expect, it } from 'vitest';

import { keywordLandingPath, landingPathFor } from './landingPath';

describe('landingPathFor', () => {
  it('links a TMDB genre id to its genre landing', () => {
    expect(landingPathFor('genre', 80)).toBe('/genre/crime');
    expect(landingPathFor('genre', 10765)).toBe('/genre/sci-fi-fantasy');
  });

  it('links a keyword id to its theme landing', () => {
    expect(landingPathFor('theme', 4565)).toBe('/theme/dystopia');
    // any keyword of the theme's set
    expect(landingPathFor('theme', 10854)).toBe('/theme/time-travel');
  });

  it('links a network id to its landing slug', () => {
    expect(landingPathFor('network', 49)).toBe('/network/hbo');
    expect(landingPathFor('network', 2552)).toBe('/network/apple-tv');
  });

  it('lower-cases ISO country and language codes', () => {
    expect(landingPathFor('country', 'GB')).toBe('/country/gb');
    expect(landingPathFor('language', 'ja')).toBe('/language/ja');
    expect(landingPathFor('language', 'JA')).toBe('/language/ja');
  });

  it('returns undefined when there is no landing, so the caller links nothing', () => {
    expect(landingPathFor('genre', 1)).toBeUndefined();
    expect(landingPathFor('theme', 999_999_999)).toBeUndefined();
    expect(landingPathFor('network', 999_999)).toBeUndefined();
    expect(landingPathFor('country', 'XX')).toBeUndefined();
    expect(landingPathFor('country', '')).toBeUndefined();
    expect(landingPathFor('language', 'xx')).toBeUndefined();
  });
});

describe('keywordLandingPath', () => {
  it('links a keyword of a theme’s set to the theme’s landing', () => {
    expect(keywordLandingPath(4565)).toBe('/theme/dystopia');
    expect(keywordLandingPath(10854)).toBe('/theme/time-travel');
  });

  it('links the keyword of a genre TMDB only has as a keyword to its genre landing', () => {
    expect(keywordLandingPath(315058)).toBe('/genre/horror');
  });

  it('returns undefined for a keyword with no landing: a plain chip', () => {
    expect(keywordLandingPath(999_999_999)).toBeUndefined();
  });
});
