import { describe, expect, it } from 'vitest';

import { navigationSignals } from './navigationTiming';

const entry = (fields: Record<string, unknown> = {}) =>
  ({
    activationStart: 0,
    connectEnd: 40,
    connectStart: 20,
    deliveryType: '',
    domainLookupEnd: 20,
    domainLookupStart: 5,
    fetchStart: 2,
    nextHopProtocol: 'h3',
    requestStart: 41,
    responseStart: 160,
    ...fields,
  }) as unknown as PerformanceNavigationTiming;

describe('navigationSignals', () => {
  it('splits the time to first byte into the phases that make it', () => {
    expect(navigationSignals(entry())).toEqual({
      nextHopProtocol: 'h3',
      ttfbBreakdown: {
        cache: 3,
        connection: 21,
        dns: 15,
        request: 119,
        waiting: 2,
      },
    });
  });

  it('counts a prerendered load from its activation, and never below zero', () => {
    expect(
      navigationSignals(entry({ activationStart: 50, fetchStart: 0 }))
        ?.ttfbBreakdown,
    ).toMatchObject({ waiting: 0 });
  });

  it('says how the browser got the document when it says so', () => {
    expect(navigationSignals(entry({ deliveryType: 'cache' }))).toMatchObject({
      deliveryType: 'cache',
    });
  });

  it('leaves out what the browser does not report', () => {
    expect(
      navigationSignals(entry({ nextHopProtocol: '', responseStart: 0 })),
    ).toEqual({});
    expect(navigationSignals(undefined)).toEqual({});
  });
});
