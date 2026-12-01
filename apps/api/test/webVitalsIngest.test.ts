import type { NavigationType, WebVitalRecord } from '@tvseri.es/schemas';
import { describe, expect, it, vi } from 'vitest';

import { metricsDynamo } from '@/routes/metrics/reads';

import { db, sqsMessages } from './db';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

const record = (navigationType: NavigationType): WebVitalRecord => ({
  client: { platform: 'web', userAgent: 'Test Browser', version: null },
  country: 'NL',
  delta: 1200,
  device: { type: 'desktop' },
  id: 'v6-1-1',
  name: 'LCP',
  navigationType,
  path: '/example-series',
  rating: 'good',
  route: '/[id]/[[...slug]]',
  timestamp: '2026-11-01T12:00:00.000Z',
  type: 'web-vital',
  value: 1200,
});

/**
 * The web-vitals records queued: the API's own request metrics (a 10%
 * sample, `middleware/metrics.ts`) go to the same queue and are left out
 */
const webVitals = () =>
  sqsMessages.filter(
    (message) => (message.body as { type?: string }).type === 'web-vital',
  );

describe('POST /metrics/web-vitals', () => {
  it('queues every navigation type web-vitals reports', async () => {
    // web-vitals 6 adds 'soft-navigation' (with `reportSoftNavs`, which the
    // web turns on; Chromium 151+ reports them)
    const batch = (
      [
        'navigate',
        'reload',
        'back-forward',
        'back-forward-cache',
        'prerender',
        'restore',
        'soft-navigation',
      ] as const
    ).map(record);

    const res = await request('/metrics/web-vitals', {
      body: batch,
      method: 'POST',
    });

    expect(res.status).toBe(204);
    expect(
      webVitals().map((message) => (message.body as WebVitalRecord).name),
    ).toEqual(batch.map(({ name }) => name));
    expect(
      webVitals().map(
        (message) => (message.body as WebVitalRecord).navigationType,
      ),
    ).toEqual(batch.map(({ navigationType }) => navigationType));
    expect(
      webVitals().every(
        (message) => message.queueUrl === 'https://sqs.test/metrics',
      ),
    ).toBe(true);
  });

  it('stamps each record with the time it arrived: a browser’s clock never names the day', async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 10, 20, 9), toFake: ['Date'] });
    const res = await request('/metrics/web-vitals', {
      body: [
        { ...record('navigate'), timestamp: '2099-01-01T00:00:00.000Z' },
        { ...record('reload'), timestamp: 'not a time' },
      ],
      method: 'POST',
    });

    expect(res.status).toBe(204);
    expect(
      webVitals().map((message) => (message.body as WebVitalRecord).timestamp),
    ).toEqual(['2026-11-20T09:00:00.000Z', '2026-11-20T09:00:00.000Z']);
    vi.useRealTimers();
  });

  it.each([
    ['an id', { id: 'v'.repeat(65) }],
    ['a route', { route: `/${'r'.repeat(256)}` }],
    ['a path', { path: `/${'p'.repeat(2048)}` }],
    ['a timestamp', { timestamp: 't'.repeat(65) }],
    ['a device type', { device: { type: 'd'.repeat(33) } }],
  ])('refuses %s longer than any real one', async (_, field) => {
    const res = await request('/metrics/web-vitals', {
      body: [{ ...record('navigate'), ...field }],
      method: 'POST',
    });

    expect(res.status).toBe(400);
    expect(webVitals()).toHaveLength(0);
  });

  it('queues the signals that separate bots from members, and a TTFB breakdown', async () => {
    const extra = {
      deliveryType: 'cache',
      nextHopProtocol: 'h3',
      ttfbBreakdown: {
        cache: 1,
        connection: 20,
        dns: 5,
        request: 120,
        waiting: 3,
      },
      webdriver: true,
    };
    const res = await request('/metrics/web-vitals', {
      body: [{ ...record('navigate'), ...extra }],
      method: 'POST',
    });

    expect(res.status).toBe(204);
    expect(webVitals().map((message) => message.body)).toEqual([
      expect.objectContaining(extra),
    ]);
  });

  it.each([
    ['a protocol', { nextHopProtocol: 'p'.repeat(17) }],
    ['a delivery type', { deliveryType: 'd'.repeat(33) }],
    ['a webdriver flag', { webdriver: 'yes' }],
    ['a breakdown', { ttfbBreakdown: { dns: 'slow' } }],
  ])('refuses %s that is not one', async (_, field) => {
    const res = await request('/metrics/web-vitals', {
      body: [{ ...record('navigate'), ...field }],
      method: 'POST',
    });

    expect(res.status).toBe(400);
  });

  it('refuses a navigation type it does not know', async () => {
    const res = await request('/metrics/web-vitals', {
      body: [{ ...record('navigate'), navigationType: 'teleport' }],
      method: 'POST',
    });

    expect(res.status).toBe(400);
    expect(webVitals()).toHaveLength(0);
  });
});

describe('the dashboard reads of /metrics/web-vitals', () => {
  it.each(['summary', 'routes', 'countries'])(
    '/%s is admin only, kept by the browser alone',
    async (view) => {
      seedUser({ role: 'admin' });
      vi.spyOn(metricsDynamo, 'send').mockImplementation(((command: never) =>
        db.send(command)) as never);
      const path = `/metrics/web-vitals/${view}?days=7`;

      expect((await request(path)).status).toBe(401);
      const admin = await request(path, { admin: true, as: USER_ID });
      expect(admin.status).toBe(200);
      expect(admin.headers.get('cache-control')).toMatch(/^private, /);
    },
  );
});
