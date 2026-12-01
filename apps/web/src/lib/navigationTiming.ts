import type { WebVitalRecord } from '@tvseri.es/schemas';

type Signals = Readonly<
  Pick<WebVitalRecord, 'deliveryType' | 'nextHopProtocol' | 'ttfbBreakdown'>
>;

type EntryWithDelivery = PerformanceNavigationTiming &
  Readonly<{ deliveryType?: string }>;

const positive = (ms: number) => Math.max(0, ms);

/**
 * What the document's own navigation entry says about how it arrived: the
 * phases of its time to first byte, the protocol it came over and how the
 * browser got it (`cache`, `navigational-prefetch`; Chromium only). Read from
 * the entry, not from web-vitals' attribution build, which adds the code for
 * every metric when only these phases are wanted. Phases as web-vitals
 * defines them (`waiting` counts from activation for a prerendered page).
 * What the browser doesn't report is left out.
 */
export function navigationSignals(
  entry: PerformanceNavigationTiming | undefined,
): Signals {
  if (!entry) return {};
  const { deliveryType } = entry as EntryWithDelivery;
  return {
    ...(deliveryType ? { deliveryType } : {}),
    ...(entry.nextHopProtocol
      ? { nextHopProtocol: entry.nextHopProtocol }
      : {}),
    ...(entry.responseStart > 0
      ? {
          ttfbBreakdown: {
            cache: positive(entry.domainLookupStart - entry.fetchStart),
            connection: positive(entry.requestStart - entry.connectStart),
            dns: positive(entry.connectStart - entry.domainLookupStart),
            request: positive(entry.responseStart - entry.requestStart),
            waiting: positive(entry.fetchStart - (entry.activationStart ?? 0)),
          },
        }
      : {}),
  };
}
