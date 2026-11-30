import { appendFileSync } from 'node:fs';

/** A positive number from the environment, else `fallback` */
export const env = (name: string, fallback: number) => {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

/** The `p` quantile (0-1) of `values`; 0 for none */
export const percentile = (values: ReadonlyArray<number>, p: number) => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return (
    sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 0
  );
};

/** One JSON line on stdout, also appended to LOAD_OUT when set */
export const writeReport = (report: unknown) => {
  const line = JSON.stringify(report);
  console.log(line);
  if (process.env.LOAD_OUT) {
    appendFileSync(process.env.LOAD_OUT, `${line}\n`);
  }
};
