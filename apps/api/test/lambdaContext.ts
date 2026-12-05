import type { Context } from 'aws-lambda';

export const lambdaContext = (remainingMs = 300_000) =>
  ({ getRemainingTimeInMillis: () => remainingMs }) as unknown as Context;
