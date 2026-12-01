import { WEB_VITALS_SAMPLE_RATE } from '@tvseri.es/constants';
import type {
  WebVitalAggregate,
  WebVitalMetricStats,
  WebVitalName,
  WebVitalRatings,
  WebVitalRecord,
  WebVitalTopItem,
} from '@tvseri.es/schemas';
import { buildHistogramBins, computeRESFromStats } from '@tvseri.es/utils';
import { Resource } from 'sst';
import {
  dailyAggregationHandler,
  sampleMultiplier,
} from '@/lib/metrics/dailyAggregation';

/**
 * Web Vitals are sampled per page load (see WEB_VITALS_SAMPLE_RATE), so counts
 * (pageviews, per-metric counts, ratings, histogram bins) are extrapolated.
 * Percentiles and the score are ratios and stay as measured.
 */
const SAMPLE_RATE_MULTIPLIER = sampleMultiplier(WEB_VITALS_SAMPLE_RATE);
const AGGREGATE_TTL_DAYS = 30;

/**
 * User agents that say they're automated: headless browsers, crawlers and lab
 * tools (a browser that sets `navigator.webdriver` is left out too). Their loads say nothing about members, and their TTFB (proxies far
 * from the edge) skews the field numbers. A bot with a plain Chrome user
 * agent still gets through: the raw table keeps the user agent for that.
 */
const BOT_USER_AGENT =
  /bot\b|bot\/|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|phantomjs|puppeteer|playwright|selenium|webdriver|facebookexternalhit|bingpreview|google-inspectiontool/i;

const isSoftNavigation = (record: WebVitalRecord) =>
  record.navigationType === 'soft-navigation';

/** A soft navigation's route row is the route's, marked */
const routeLabel = (record: WebVitalRecord) =>
  isSoftNavigation(record) ? `${record.route} (soft)` : record.route;

const deviceOf = (record: WebVitalRecord) => record.device.type;

const groupBy = (
  records: WebVitalRecord[],
  keyOf: (record: WebVitalRecord) => string,
) => {
  const groups = new Map<string, WebVitalRecord[]>();
  for (const record of records) {
    const key = keyOf(record);
    const group = groups.get(key);
    if (group) group.push(record);
    else groups.set(key, [record]);
  }
  return groups;
};

/**
 * CLS and INP are reported again, under the same id, each time the page is
 * hidden; the API stamps each report with its arrival time, so each is its
 * own raw row. Keep the last, the metric's final value.
 */
const lastReports = (records: WebVitalRecord[]) => {
  const byId = new Map<string, WebVitalRecord>();
  for (const record of records) {
    const kept = byId.get(record.id);
    if (!kept || record.timestamp >= kept.timestamp) {
      byId.set(record.id, record);
    }
  }
  return [...byId.values()];
};

/** By its user agent, or by the browser saying it is driven (`navigator.webdriver`) */
const isFromBot = (record: WebVitalRecord) =>
  record.webdriver === true ||
  BOT_USER_AGENT.test(record.client.userAgent ?? '');

/**
 * A day's Web Vitals as MetricsWebVitalsAggregated rows: filters in pk, the
 * dimension in sk.
 *
 * pk patterns:
 *   "<date>"                         → No filters
 *   "<date>#D#<device>"              → Device filter
 *   "<date>#C#<country>"             → Country filter
 *   "<date>#D#<device>#C#<country>"  → Device + Country filter
 *
 * sk patterns:
 *   "SUMMARY"        → Totals for this filter combo
 *   "R#<route>"      → Route metrics; "R#<route> (soft)" for its soft
 *                      navigations, which no other row counts
 *   "C#<country>"    → Country metrics (when pk has no country filter)
 *   "D#<device>"     → Device metrics (when pk has no device filter)
 */
export const aggregateWebVitals = (
  rawRecords: WebVitalRecord[],
  date: string,
): WebVitalAggregate[] => {
  const records = lastReports(rawRecords).filter(
    (record) => !isFromBot(record),
  );
  if (records.length === 0) return [];

  const expiresAt =
    Math.floor(Date.now() / 1000) + AGGREGATE_TTL_DAYS * 24 * 60 * 60;

  const createMetricStats = (
    recs: WebVitalRecord[],
    metricName: WebVitalName,
  ): WebVitalMetricStats => {
    const filtered = recs.filter((r) => r.name === metricName);
    const values = filtered.map((r) => r.value);
    const sorted = [...values].sort((a, b) => a - b);
    const count = sorted.length;

    const percentile = (p: number): number => {
      if (count === 0) return 0;
      const index = Math.ceil((p / 100) * count) - 1;
      return sorted[Math.max(0, index)] ?? 0;
    };

    const ratings: WebVitalRatings = { good: 0, needsImprovement: 0, poor: 0 };
    for (const rec of filtered) {
      if (rec.rating === 'good') ratings.good += SAMPLE_RATE_MULTIPLIER;
      else if (rec.rating === 'needs-improvement')
        ratings.needsImprovement += SAMPLE_RATE_MULTIPLIER;
      else ratings.poor += SAMPLE_RATE_MULTIPLIER;
    }

    return {
      count: count * SAMPLE_RATE_MULTIPLIER,
      histogram: {
        bins: buildHistogramBins(values, metricName).map(
          (bin) => bin * SAMPLE_RATE_MULTIPLIER,
        ),
      },
      p75: percentile(75),
      p90: percentile(90),
      p95: percentile(95),
      p99: percentile(99),
      ratings,
    };
  };

  // Each metric has its own id: a load is counted by its TTFB, the one
  // metric web-vitals reports for every load (and bfcache restore), visible
  // or not, interacted with or not. Distinct ids: a re-sent row counts once
  const countPageviews = (recs: WebVitalRecord[]): number => {
    const loads = new Set(
      recs.filter((r) => r.name === 'TTFB').map((r) => r.id),
    );
    return loads.size * SAMPLE_RATE_MULTIPLIER;
  };

  const createAggregate = (
    recs: WebVitalRecord[],
    pk: string,
    sk: string,
    gsiKeys?: Partial<
      Pick<
        WebVitalAggregate,
        'GSI1PK' | 'GSI1SK' | 'GSI2PK' | 'GSI2SK' | 'GSI3PK' | 'GSI3SK'
      >
    >,
    extras?: Partial<Pick<WebVitalAggregate, 'topCountries' | 'topRoutes'>>,
  ): WebVitalAggregate => {
    const CLS = createMetricStats(recs, 'CLS');
    const FCP = createMetricStats(recs, 'FCP');
    const INP = createMetricStats(recs, 'INP');
    const LCP = createMetricStats(recs, 'LCP');
    const TTFB = createMetricStats(recs, 'TTFB');
    const stats = { CLS, FCP, INP, LCP, TTFB };

    // RES from the p75s (packages/utils realExperienceScore.ts)
    const score = computeRESFromStats(stats);

    return {
      CLS,
      date,
      expiresAt,
      FCP,
      INP,
      LCP,
      pageviews: countPageviews(recs),
      pk,
      score,
      sk,
      TTFB,
      type: 'web-vital-aggregate',
      ...gsiKeys,
      ...extras,
    };
  };

  const topItems = (groups: Map<string, WebVitalRecord[]>) =>
    [...groups]
      .map(([value, recs]): WebVitalTopItem => {
        const { pageviews, score } = createAggregate(recs, '', '');
        return { pageviews, score, value };
      })
      .sort((a, b) => b.pageviews - a.pageviews)
      .slice(0, 25);

  /**
   * One filter combination's rows. The totals and the country and device
   * breakdowns count page loads only; soft navigations get route rows of
   * their own, so their TTFB of 0 and extra views don't flatter the loads.
   */
  const rowsFor = (
    recs: WebVitalRecord[],
    pk: string,
    breakdowns: Readonly<{ countries?: boolean; devices?: boolean }>,
  ): WebVitalAggregate[] => {
    // Only the unfiltered rows are indexed and carry the top lists
    const unfiltered = pk === date;
    const loads = recs.filter((rec) => !isSoftNavigation(rec));
    const rows: WebVitalAggregate[] = [];

    if (loads.length > 0) {
      const tops = unfiltered
        ? {
            topCountries: topItems(groupBy(loads, (rec) => rec.country)),
            topRoutes: topItems(groupBy(loads, (rec) => rec.route)),
          }
        : undefined;
      rows.push(createAggregate(loads, pk, 'SUMMARY', undefined, tops));
    }

    for (const [route, routeRecs] of groupBy(recs, routeLabel)) {
      const sk = `R#${route}`;
      const gsi = unfiltered ? { GSI1PK: sk, GSI1SK: date } : undefined;
      rows.push(createAggregate(routeRecs, pk, sk, gsi));
    }

    if (breakdowns.countries) {
      for (const [country, countryRecs] of groupBy(
        loads,
        (rec) => rec.country,
      )) {
        const sk = `C#${country}`;
        const gsi = unfiltered ? { GSI2PK: sk, GSI2SK: date } : undefined;
        rows.push(createAggregate(countryRecs, pk, sk, gsi));
      }
    }

    if (breakdowns.devices) {
      for (const [device, deviceRecs] of groupBy(loads, deviceOf)) {
        const sk = `D#${device}`;
        const gsi = unfiltered ? { GSI3PK: sk, GSI3SK: date } : undefined;
        rows.push(createAggregate(deviceRecs, pk, sk, gsi));
      }
    }

    return rows;
  };

  const aggregates = rowsFor(records, date, { countries: true, devices: true });

  for (const [device, deviceRecs] of groupBy(records, deviceOf)) {
    aggregates.push(
      ...rowsFor(deviceRecs, `${date}#D#${device}`, { countries: true }),
    );
    for (const [country, recs] of groupBy(deviceRecs, (rec) => rec.country)) {
      aggregates.push(...rowsFor(recs, `${date}#D#${device}#C#${country}`, {}));
    }
  }

  for (const [country, countryRecs] of groupBy(records, (rec) => rec.country)) {
    aggregates.push(
      ...rowsFor(countryRecs, `${date}#C#${country}`, { devices: true }),
    );
  }

  return aggregates;
};

/** Writes a day's raw Web Vitals as pre-computed aggregates */
export const webVitalsAggregation = dailyAggregationHandler({
  aggregate: aggregateWebVitals,
  label: 'web-vitals-aggregate',
  source: 'WEB',
  tableName: () => Resource.MetricsWebVitalsAggregated.name,
});
