import { describe, expect, it } from 'vitest';

import { getMetricStatus, hasSamples } from './web-vitals';

describe('getMetricStatus', () => {
  it('rates RES of exactly 90 as needs improvement, above it as great', () => {
    expect(getMetricStatus('res', 90)).toBe('needsImprovement');
    expect(getMetricStatus('res', 91)).toBe('great');
    expect(getMetricStatus('res', 50)).toBe('needsImprovement');
    expect(getMetricStatus('res', 49)).toBe('poor');
  });
});

describe('hasSamples', () => {
  const stats = (count: number) => ({
    count,
    p75: 0,
    p90: 0,
    p95: 0,
    p99: 0,
    ratings: { good: 0, needsImprovement: 0, poor: 0 },
  });
  const data = {
    CLS: stats(4),
    FCP: stats(4),
    INP: stats(0),
    LCP: stats(4),
    score: 80,
    TTFB: stats(4),
  };

  it('is false for a metric nothing was measured on, so it rates nothing', () => {
    expect(hasSamples('inp', data)).toBe(false);
    expect(hasSamples('lcp', data)).toBe(true);
  });

  it('counts RES as measured whenever there is data', () => {
    expect(hasSamples('res', data)).toBe(true);
    expect(hasSamples('res', null)).toBe(false);
  });
});
