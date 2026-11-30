import { describe, expect, it, vi } from 'vitest';

const configs = vi.hoisted(() => [] as unknown[]);
vi.mock('@aws-sdk/client-sesv2', async (original) => ({
  ...(await original<typeof import('@aws-sdk/client-sesv2')>()),
  SESv2Client: class {
    constructor(config: unknown) {
      configs.push(config);
    }
  },
}));

await import('./email');

// A hung SES call must not wait out the Lambda's own timeout (auth-35)
describe('the SES client', () => {
  it('gives up on a send after a bounded time, and says so', () => {
    expect(configs).toHaveLength(1);
    expect(configs[0]).toMatchObject({
      requestHandler: {
        connectionTimeout: expect.any(Number),
        requestTimeout: 5_000,
        throwOnRequestTimeout: true,
      },
    });
  });
});
