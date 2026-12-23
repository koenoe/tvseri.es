import { isAnswered } from '@/lib/deadline';

/**
 * Logs a structured warning for a failure the caller recovers from (a
 * best-effort read or write, a skipped item). Only the error message is
 * logged: no stack traces or sensitive details.
 */
export const logWarn = (message: string, error: unknown) => {
  console.warn(
    JSON.stringify({
      level: 'warn',
      message,
      reason: error instanceof Error ? error.message : String(error),
    }),
  );
};

/**
 * For a load that may be a refresh behind the answer: a failure after the
 * request was answered is the Lambda's freeze (`isAnswered`), nobody waited
 * for it and a later read tries again, so it isn't logged. Every attempt
 * still counts in the dependency metrics.
 */
export const logLoadFailure = (message: string, error: unknown) => {
  if (!isAnswered()) {
    logWarn(message, error);
  }
};
