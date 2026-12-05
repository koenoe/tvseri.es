/**
 * For every AWS SDK client's `requestHandler`: without them a hung call (lost
 * connection, stalled service) waits out the Lambda's timeout; with them it
 * fails as a TimeoutError, which the SDK retries as transient, and a fresh
 * attempt usually lands.
 * `requestTimeout` stops at the response headers, so a big Query or Scan page's
 * body doesn't count. 3 s (connecting included) is far past a healthy DynamoDB,
 * SQS or KMS call and keeps the default three attempts inside the API's 14 s
 * request timeout. 0 leaves only the connection timeout, for calls whose
 * healthy latency the caller can't bound.
 */
export const awsHttpOptions = (requestTimeout = 3_000) =>
  ({
    connectionTimeout: 1_000,
    requestTimeout,
    // Without it the SDK only logs a warning when requestTimeout passes
    throwOnRequestTimeout: true,
  }) as const;
