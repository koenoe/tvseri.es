import type {
  WebVitalName,
  WebVitalRecord,
  WebVitalTopItem,
} from '@tvseri.es/schemas';

type WebVitalRating = WebVitalRecord['rating'];

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { aggregateWebVitals } from './webVitalsAggregation';

/**
 * Past bug 1b9d8dbe5: CLS and INP are reported again under the same id each
 * time the page is hidden, and every report was a row of its own, so a load
 * that was hidden twice counted twice, once at a value it no longer had.
 */

fc.configureGlobal({ seed: 20261205 });

const DAY = '2026-11-30';
const NAMES: ReadonlyArray<WebVitalName> = ['CLS', 'FCP', 'INP', 'LCP', 'TTFB'];
const RATINGS: ReadonlyArray<WebVitalRating> = [
  'good',
  'needs-improvement',
  'poor',
];

/** Seconds into the day, as the API stamps a report's arrival */
const stamp = (seconds: number) =>
  `${DAY}T${new Date(seconds * 1000).toISOString().slice(11, 19)}.000Z`;

const reportArb = fc.record({
  delta: fc.integer({ max: 5000, min: 0 }),
  rating: fc.constantFrom(...RATINGS),
  value: fc.integer({ max: 5000, min: 0 }),
});

/** A metric's final report, with the reports the page sent before it */
const metricArb = fc.record({
  country: fc.constantFrom('GB', 'NL', 'US'),
  device: fc.constantFrom('desktop', 'mobile'),
  earlier: fc.array(reportArb, { maxLength: 3 }),
  final: reportArb,
  // Leaves room before it for the earlier reports' stamps
  finalAt: fc.integer({ max: 86_399, min: 10 }),
  load: fc.nat({ max: 5 }),
  name: fc.constantFrom(...NAMES),
  route: fc.constantFrom('/', '/[id]/[[...slug]]', '/u/[username]'),
  soft: fc.boolean(),
});

type Metric = typeof metricArb extends fc.Arbitrary<infer T> ? T : never;

const recordOf = (
  metric: Metric,
  report: Readonly<{ delta: number; rating: WebVitalRating; value: number }>,
  at: number,
): WebVitalRecord => ({
  client: { platform: 'web', userAgent: 'Mozilla/5.0 Chrome', version: null },
  country: metric.country,
  delta: report.delta,
  device: { type: metric.device },
  // web-vitals' id: one per metric and load
  id: `v5-${metric.load}-${metric.name}`,
  name: metric.name,
  navigationType: metric.soft ? 'soft-navigation' : 'navigate',
  path: metric.route,
  rating: report.rating,
  route: metric.route,
  timestamp: stamp(at),
  type: 'web-vital',
  value: report.value,
});

/** One metric per id: the first drawn for an id wins */
const distinctMetrics = fc
  .array(metricArb, { maxLength: 12 })
  .map((metrics) => {
    const seen = new Set<string>();
    return metrics.filter((metric) => {
      const id = `${metric.load}-${metric.name}`;
      if (seen.has(id)) {
        return false;
      }
      seen.add(id);
      return true;
    });
  });

const byValue = (items: ReadonlyArray<WebVitalTopItem> | undefined) =>
  items && [...items].sort((a, b) => a.value.localeCompare(b.value));

/**
 * The aggregate rows, keyed, without the TTL the clock stamps. A top list
 * orders ties by the scan, which has no order of its own: compared as sets.
 */
const rowsOf = (records: WebVitalRecord[]) =>
  Object.fromEntries(
    aggregateWebVitals(records, DAY).map(({ expiresAt: _, ...row }) => [
      `${row.pk}|${row.sk}`,
      {
        ...row,
        topCountries: byValue(row.topCountries),
        topRoutes: byValue(row.topRoutes),
      },
    ]),
  );

describe('web vitals aggregation (properties)', () => {
  it('metrics-1: a metric reported again counts once, by its final value, whatever order the reports arrive in', () => {
    /** The raw rows, final and earlier reports, in the scan's own order */
    const scanArb = distinctMetrics.chain((metrics) => {
      const rows = metrics.flatMap((metric) => [
        recordOf(metric, metric.final, metric.finalAt),
        ...metric.earlier.map((report, index) =>
          recordOf(metric, report, metric.finalAt - 1 - index),
        ),
      ]);
      return fc
        .shuffledSubarray(rows, {
          maxLength: rows.length,
          minLength: rows.length,
        })
        .map((scanned) => ({ metrics, scanned }));
    });
    fc.assert(
      fc.property(scanArb, ({ metrics, scanned }) => {
        const finals = metrics.map((metric) =>
          recordOf(metric, metric.final, metric.finalAt),
        );
        expect(rowsOf(scanned)).toEqual(rowsOf(finals));
      }),
      { numRuns: 200 },
    );
  });
});
