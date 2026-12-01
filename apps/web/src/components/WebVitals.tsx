'use client';

import { WEB_VITALS_SAMPLE_RATE } from '@tvseri.es/constants';
import type { WebVitalRecord } from '@tvseri.es/schemas';
import { useEffect } from 'react';
import type { Metric } from 'web-vitals';

import { navigationSignals } from '@/lib/navigationTiming';
import { toRouteTemplate } from '@/lib/routeTemplate';

const METRICS_ENDPOINT = '/api/metrics/web-vitals';
// The API takes at most 50 records a batch
const MAX_BATCH = 50;

type QueuedRecord = Omit<WebVitalRecord, 'country'>;

function getDeviceType(): string {
  const width = window.innerWidth;
  if (width < 768) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

let metricsQueue: QueuedRecord[] = [];
let isInitialized = false;
/** The page a back/forward cache restore showed, kept for its late CLS/INP */
let restoredPath: string | null = null;

/**
 * The path a metric belongs to: the navigation it measures (the landing URL
 * for a load, the new URL for a soft navigation), not the page current when
 * it's reported. CLS and INP arrive at page-hide, often routes later.
 */
function metricPath(metric: Metric): string {
  // A bfcache restore carries the first load's URL; the page restored is
  // the one that was left
  if (metric.navigationType === 'back-forward-cache') {
    return restoredPath ?? location.pathname;
  }
  if (!metric.navigationURL) return location.pathname;
  return new URL(metric.navigationURL, location.href).pathname;
}

/**
 * How the document arrived, for a load's TTFB only: a soft navigation or a
 * restore has no document load of its own, and the entry is the first one's.
 */
function deliverySignals(metric: Metric) {
  if (
    metric.name !== 'TTFB' ||
    metric.navigationType === 'soft-navigation' ||
    metric.navigationType === 'back-forward-cache'
  ) {
    return {};
  }
  const [entry] = performance.getEntriesByType('navigation');
  return navigationSignals(entry as PerformanceNavigationTiming | undefined);
}

/** Send metrics using fetch with keepalive (preferred) or sendBeacon fallback. */
function sendBeacon(metrics: QueuedRecord[]): void {
  if (metrics.length === 0) return;

  const body = JSON.stringify(metrics);

  try {
    if ('keepalive' in Request.prototype) {
      fetch(METRICS_ENDPOINT, {
        body,
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        method: 'POST',
      }).catch(() => {
        // Fire-and-forget: a lost batch is not retried
      });
    } else if (navigator.sendBeacon) {
      navigator.sendBeacon(METRICS_ENDPOINT, body);
    }
  } catch {
    // Fire-and-forget: a lost batch is not retried
  }
}

function flush(): void {
  if (metricsQueue.length === 0) return;

  const metrics = [...metricsQueue];
  metricsQueue = [];

  sendBeacon(metrics);
}

/**
 * Queue a metric. The queue is sent when the page is hidden (CLS and INP are
 * only final then anyway), so a session costs one request however many soft
 * navigations it reports.
 */
function queueMetric(metric: Metric): void {
  const path = metricPath(metric);
  metricsQueue.push({
    client: {
      platform: 'web',
      userAgent: navigator.userAgent,
      version: null,
    },
    delta: metric.delta,
    device: {
      type: getDeviceType(),
    },
    id: metric.id,
    name: metric.name,
    navigationType: metric.navigationType,
    path,
    rating: metric.rating,
    route: toRouteTemplate(path),
    timestamp: new Date().toISOString(),
    type: 'web-vital',
    value: metric.value,
    // Automation says so about itself; the user agent alone lets it through
    webdriver: navigator.webdriver === true,
    ...deliverySignals(metric),
  });

  if (metricsQueue.length >= MAX_BATCH) {
    flush();
  }
}

function initWebVitals(): void {
  if (isInitialized) return;
  isInitialized = true;

  // Sampled per page load: unsampled loads don't even load web-vitals, so they
  // send nothing (no Vercel function run). The aggregation scales counts up.
  if (Math.random() >= WEB_VITALS_SAMPLE_RATE) return;

  import('web-vitals').then(({ onCLS, onFCP, onINP, onLCP, onTTFB }) => {
    // Before web-vitals' own listener, which reports the restore's TTFB
    addEventListener('pageshow', (event) => {
      if (event.persisted) restoredPath = location.pathname;
    });

    // Where the browser measures soft navigations (Chromium 151+), each gets
    // its own metrics (navigationType 'soft-navigation') and the load's CLS
    // and INP stop at the first one; elsewhere they cover the whole visit
    const opts = { reportSoftNavs: true };
    onCLS(queueMetric, opts);
    onFCP(queueMetric, opts);
    onINP(queueMetric, opts);
    onLCP(queueMetric, opts);
    onTTFB(queueMetric, opts);

    // Not pagehide: leaving fires it before visibilitychange, where
    // web-vitals reports CLS and INP, which would cost a second request.
    // Every current browser fires visibilitychange on unload.
    addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush();
    });
  });
}

/**
 * Web Vitals collection (LCP, INP, CLS, FCP, TTFB) for a sample of page
 * loads, sent in one batch when the page is hidden. Each record carries the
 * path of the navigation it measures and its route template
 * (`/[id]/[[...slug]]`). Render once, in the root layout.
 */
export default function WebVitals() {
  // Starts collection once, after hydration: there is no render output, so
  // an effect is the only place for it.
  useEffect(() => {
    initWebVitals();
  }, []);

  return null;
}
