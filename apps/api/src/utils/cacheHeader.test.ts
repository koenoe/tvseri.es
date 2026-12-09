import { describe, expect, it } from 'vitest';

import {
  cacheHeader,
  PARTIAL_CACHE_CONTROL,
  PARTIAL_TTL,
  STAND_IN_CACHE_CONTROL,
} from './cacheHeader';

// Literal strings on purpose: the CDN and browsers see exactly these, so a
// change to CACHE_LIFE or the builder must show up here
describe('cacheHeader', () => {
  it('builds each profile’s public header, stale-if-error matching the stale window', () => {
    expect(cacheHeader('config')).toBe(
      'public, max-age=300, s-maxage=300, stale-while-revalidate=300, stale-if-error=300',
    );
    expect(cacheHeader('configOrigin')).toBe(
      'public, max-age=0, s-maxage=31536000, stale-while-revalidate=86400, stale-if-error=86400',
    );
    expect(cacheHeader('immutable')).toBe(
      'public, max-age=31536000, s-maxage=31536000, immutable',
    );
    expect(cacheHeader('long')).toBe(
      'public, max-age=2629800, s-maxage=2629800, stale-while-revalidate=86400, stale-if-error=86400',
    );
    expect(cacheHeader('medium')).toBe(
      'public, max-age=604800, s-maxage=604800, stale-while-revalidate=86400, stale-if-error=86400',
    );
    expect(cacheHeader('metrics')).toBe(
      'public, max-age=86400, s-maxage=86400',
    );
    expect(cacheHeader('profileLookup')).toBe(
      'public, max-age=60, s-maxage=60, stale-while-revalidate=600, stale-if-error=600',
    );
    expect(cacheHeader('short')).toBe(
      'public, max-age=86400, s-maxage=86400, stale-while-revalidate=21600, stale-if-error=21600',
    );
    expect(cacheHeader('stats')).toBe(
      'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800, stale-if-error=604800',
    );
    expect(cacheHeader('statsCurrent')).toBe(
      'public, max-age=300, s-maxage=300, stale-while-revalidate=86400, stale-if-error=86400',
    );
    expect(cacheHeader('unavailable')).toBe(
      'public, max-age=300, s-maxage=30, stale-while-revalidate=86400, stale-if-error=86400',
    );
  });

  it('lets only the browser keep a private answer', () => {
    expect(cacheHeader('metrics', { scope: 'private' })).toBe(
      'private, max-age=86400',
    );
    expect(cacheHeader('short', { scope: 'private' })).toBe(
      'private, max-age=86400',
    );
  });
});

describe('incomplete and stand-in answers', () => {
  it('keeps an incomplete answer 5 minutes in the browser, an hour at the CDN and in the Cache table', () => {
    expect(PARTIAL_CACHE_CONTROL).toBe('public, max-age=300, s-maxage=3600');
    expect(PARTIAL_TTL).toBe(3600);
  });

  it('keeps a stand-in 30 seconds at the CDN, never in the browser', () => {
    expect(STAND_IN_CACHE_CONTROL).toBe('public, max-age=0, s-maxage=30');
  });
});
