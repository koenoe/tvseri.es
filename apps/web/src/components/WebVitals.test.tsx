// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Metric } from 'web-vitals';

type Report = (metric: Metric) => void;

const reporters = vi.hoisted(() => ({
  calls: [] as Array<
    Readonly<{ name: string; opts: unknown; report: (m: unknown) => void }>
  >,
}));

vi.mock('web-vitals', () => {
  const on = (name: string) => (report: Report, opts?: unknown) => {
    reporters.calls.push({ name, opts, report: report as never });
  };
  return {
    onCLS: on('CLS'),
    onFCP: on('FCP'),
    onINP: on('INP'),
    onLCP: on('LCP'),
    onTTFB: on('TTFB'),
  };
});

const metric = (
  name: Metric['name'],
  navigationURL: string,
  navigationType: Metric['navigationType'] = 'navigate',
): Metric =>
  ({
    delta: 1,
    entries: [],
    id: `v6-${name}-${navigationURL}`,
    name,
    navigationId: 1,
    navigationType,
    navigationURL,
    rating: 'good',
    value: 1,
  }) as Metric;

const report = (value: Metric) => {
  for (const call of reporters.calls) {
    if (call.name === value.name) call.report(value);
  }
};

const hide = () => {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    value: 'hidden',
  });
  // It bubbles to window, as in a browser
  document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
};

/** Every record beaconed so far */
const sent = (fetchMock: ReturnType<typeof vi.fn>) =>
  fetchMock.mock.calls.flatMap(([, init]) =>
    JSON.parse((init as RequestInit).body as string),
  ) as Array<Record<string, unknown>>;

/** Renders WebVitals on a fresh module, sampled in, once web-vitals has loaded */
const start = async () => {
  vi.resetModules();
  const { default: WebVitals } = await import('./WebVitals');
  render(<WebVitals />);
  await vi.waitFor(() => expect(reporters.calls).toHaveLength(5));
};

/** jsdom has no navigation entries */
const navigationEntries = (entries: PerformanceNavigationTiming[]) => {
  Object.defineProperty(performance, 'getEntriesByType', {
    configurable: true,
    value: () => entries,
  });
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  reporters.calls.length = 0;
  navigationEntries([]);
  vi.spyOn(Math, 'random').mockReturnValue(0);
  fetchMock = vi.fn(() => Promise.resolve(new Response(null)));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('WebVitals', () => {
  it('stamps a load with the route it landed on, not the one current when the page is hidden', async () => {
    window.history.replaceState(null, '', '/1396/breaking-bad');
    await start();

    act(() => {
      report(metric('TTFB', 'https://www.tvseri.es/'));
      // CLS and INP arrive at page-hide, after a soft navigation to a show
      report(metric('CLS', 'https://www.tvseri.es/'));
      hide();
    });

    expect(sent(fetchMock)).toEqual([
      expect.objectContaining({ name: 'TTFB', path: '/', route: '/' }),
      expect.objectContaining({ name: 'CLS', path: '/', route: '/' }),
    ]);
  });

  it('reports a soft navigation as its own, on its own route, in the same one request', async () => {
    window.history.replaceState(null, '', '/');
    await start();

    act(() => {
      for (const name of ['TTFB', 'FCP', 'LCP', 'CLS', 'INP'] as const) {
        report(metric(name, 'https://www.tvseri.es/'));
      }
      for (const name of ['TTFB', 'FCP', 'LCP'] as const) {
        report(
          metric(
            name,
            'https://www.tvseri.es/1396/breaking-bad',
            'soft-navigation',
          ),
        );
      }
    });
    expect(fetchMock).not.toHaveBeenCalled();

    act(hide);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sent(fetchMock).at(-1)).toMatchObject({
      name: 'LCP',
      navigationType: 'soft-navigation',
      path: '/1396/breaking-bad',
      route: '/[id]/[[...slug]]',
    });
    // web-vitals only splits soft navigations out when asked
    expect(reporters.calls.map((call) => call.opts)).toEqual(
      Array(5).fill({ reportSoftNavs: true }),
    );
  });

  it('sends one request when the page is left, though pagehide comes before CLS and INP', async () => {
    window.history.replaceState(null, '', '/');
    await start();

    act(() => {
      report(metric('TTFB', 'https://www.tvseri.es/'));
      // Leaving fires pagehide, then visibilitychange; web-vitals reports CLS
      // and INP on the latter
      window.dispatchEvent(new Event('pagehide'));
      report(metric('CLS', 'https://www.tvseri.es/'));
      hide();
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sent(fetchMock)).toHaveLength(2);
  });

  it('stamps a page restored from the back/forward cache with the page restored, even when its CLS arrives routes later', async () => {
    window.history.replaceState(null, '', '/');
    await start();

    act(() => {
      window.history.replaceState(null, '', '/discover');
      window.dispatchEvent(
        new PageTransitionEvent('pageshow', { persisted: true }),
      );
      // web-vitals carries the first load's URL into the restore
      report(metric('TTFB', 'https://www.tvseri.es/', 'back-forward-cache'));
      window.history.pushState(null, '', '/1396/breaking-bad');
      report(metric('CLS', 'https://www.tvseri.es/', 'back-forward-cache'));
      hide();
    });

    expect(sent(fetchMock)).toEqual([
      expect.objectContaining({ name: 'TTFB', path: '/discover' }),
      expect.objectContaining({
        name: 'CLS',
        path: '/discover',
        route: '/discover',
      }),
    ]);
  });

  it('flags a browser that is driven, on every record', async () => {
    window.history.replaceState(null, '', '/');
    vi.stubGlobal('navigator', { userAgent: 'Test', webdriver: true });
    await start();

    act(() => {
      report(metric('LCP', 'https://www.tvseri.es/'));
      report(metric('CLS', 'https://www.tvseri.es/'));
      hide();
    });

    expect(sent(fetchMock).map((record) => record.webdriver)).toEqual([
      true,
      true,
    ]);
  });

  it('sends how the page was delivered with its TTFB, not with other metrics or soft navigations', async () => {
    window.history.replaceState(null, '', '/');
    navigationEntries([
      {
        activationStart: 0,
        connectEnd: 40,
        connectStart: 20,
        deliveryType: '',
        domainLookupEnd: 20,
        domainLookupStart: 5,
        fetchStart: 2,
        nextHopProtocol: 'h2',
        requestStart: 41,
        responseStart: 160,
      } as unknown as PerformanceNavigationTiming,
    ]);
    await start();

    act(() => {
      report(metric('TTFB', 'https://www.tvseri.es/'));
      report(metric('LCP', 'https://www.tvseri.es/'));
      report(metric('TTFB', 'https://www.tvseri.es/', 'soft-navigation'));
      hide();
    });

    const [ttfb, lcp, soft] = sent(fetchMock);
    expect(ttfb).toMatchObject({
      nextHopProtocol: 'h2',
      ttfbBreakdown: { dns: 15, request: 119 },
    });
    expect(lcp).not.toHaveProperty('ttfbBreakdown');
    expect(lcp).not.toHaveProperty('nextHopProtocol');
    expect(soft).not.toHaveProperty('ttfbBreakdown');
    expect(soft).not.toHaveProperty('nextHopProtocol');
  });
});
