/** API latency histograms (milliseconds), merged by summing bins */

import { countIntoBins, percentileFromBins } from './histogram';

const LATENCY_HISTOGRAM_EDGES: readonly number[] = [
  0,
  10,
  25,
  50,
  75,
  100,
  150,
  200,
  300,
  500,
  750,
  1000,
  1500,
  2000,
  3000,
  5000,
  Infinity,
] as const;

export const buildLatencyHistogramBins = (latencies: number[]): number[] =>
  countIntoBins(latencies, LATENCY_HISTOGRAM_EDGES);

/** A percentile (0–100) of the latency bins, in milliseconds */
export const percentileFromLatencyHistogram = (
  bins: number[],
  percentile: number,
): number => percentileFromBins(bins, LATENCY_HISTOGRAM_EDGES, percentile);
