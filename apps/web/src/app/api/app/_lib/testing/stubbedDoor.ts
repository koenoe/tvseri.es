import { beforeEach, vi } from 'vitest';

import { useStubApi, verifyStubToken } from './appCall';

/**
 * Imported by the test of an app route, before its `await import('./route')`:
 * the auth server takes the stub's tokens, the cached reads (`'use cache'`)
 * run uncached, and the API is the stub, in-process, afresh for each test.
 * A test that mocks either module its own way does without this one.
 */

/** The auth server's client: a test answers `verify` itself for a bad token */
const authClient = { verify: vi.fn() };
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
  revalidateTag: () => undefined,
}));

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

export { authClient };
