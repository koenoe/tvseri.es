import type { NavigationType, WebVitalRecord } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { aggregateWebVitals } from './webVitalsAggregation';

const DAY = '2026-11-30';
const MEMBER_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36';

type Load = Readonly<{
  id: string;
  navigationType?: NavigationType;
  route?: string;
  ttfb?: number;
  userAgent?: string | null;
  webdriver?: boolean;
}>;

/** One page load's TTFB row, as the raw table holds it */
const load = ({
  id,
  navigationType = 'navigate',
  route = '/',
  ttfb = 30,
  userAgent = MEMBER_UA,
  webdriver,
}: Load): WebVitalRecord => ({
  client: { platform: 'web', userAgent, version: null },
  country: 'GB',
  delta: ttfb,
  device: { type: 'desktop' },
  id,
  name: 'TTFB',
  navigationType,
  path: route,
  rating: 'good',
  route,
  timestamp: `${DAY}T10:00:00.000Z`,
  type: 'web-vital',
  value: ttfb,
  ...(webdriver === undefined ? {} : { webdriver }),
});

const row = (rows: ReturnType<typeof aggregateWebVitals>, sk: string) =>
  rows.find((item) => item.pk === DAY && item.sk === sk);

describe('aggregateWebVitals', () => {
  it.each([
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/159.0.8154.6 Safari/537.36',
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse',
  ])('leaves out a load by a known bot (%s)', (userAgent) => {
    const rows = aggregateWebVitals(
      [load({ id: 'member' }), load({ id: 'bot', ttfb: 4000, userAgent })],
      DAY,
    );

    // One member load, scaled by the 25% sample
    expect(row(rows, 'SUMMARY')).toMatchObject({ pageviews: 4 });
    expect(row(rows, 'R#/')?.TTFB.p75).toBe(30);
  });

  it('leaves out a load by a browser that says it is driven, whatever its user agent', () => {
    const rows = aggregateWebVitals(
      [
        load({ id: 'member', webdriver: false }),
        load({ id: 'older client' }),
        load({ id: 'driven', ttfb: 4000, webdriver: true }),
      ],
      DAY,
    );

    // Two member loads, scaled by the 25% sample
    expect(row(rows, 'SUMMARY')).toMatchObject({ pageviews: 8 });
    expect(row(rows, 'R#/')?.TTFB.p75).toBe(30);
  });

  it('reports a soft navigation on its own route row, out of the load totals', async () => {
    const rows = aggregateWebVitals(
      [
        load({ id: 'hard', route: '/[id]/[[...slug]]', ttfb: 40 }),
        load({
          id: 'soft',
          navigationType: 'soft-navigation',
          route: '/[id]/[[...slug]]',
          // web-vitals reports a soft navigation's TTFB as 0
          ttfb: 0,
        }),
      ],
      DAY,
    );

    expect(row(rows, 'SUMMARY')).toMatchObject({ pageviews: 4 });
    expect(row(rows, 'SUMMARY')?.TTFB.p75).toBe(40);
    expect(row(rows, 'R#/[id]/[[...slug]]')).toMatchObject({ pageviews: 4 });
    expect(row(rows, 'R#/[id]/[[...slug]]')?.TTFB.p75).toBe(40);
    expect(row(rows, 'R#/[id]/[[...slug]] (soft)')).toMatchObject({
      GSI1PK: 'R#/[id]/[[...slug]] (soft)',
      pageviews: 4,
    });
    expect(
      rows.find(
        (item) =>
          item.pk === `${DAY}#D#desktop` &&
          item.sk === 'R#/[id]/[[...slug]] (soft)',
      ),
    ).toBeDefined();
    expect(row(rows, 'D#desktop')).toMatchObject({ pageviews: 4 });
  });

  it('counts a metric reported again (each time the page is hidden) once, by its last value', async () => {
    const cls = (value: number, time: string): WebVitalRecord => ({
      ...load({ id: 'v6-cls' }),
      delta: value,
      name: 'CLS',
      timestamp: `${DAY}T${time}.000Z`,
      value,
    });

    const rows = aggregateWebVitals(
      [cls(0.2, '10:05:00'), cls(0, '10:00:00'), cls(0, '10:00:00')],
      DAY,
    );

    expect(row(rows, 'R#/')?.CLS).toMatchObject({ count: 4, p75: 0.2 });
  });
});
