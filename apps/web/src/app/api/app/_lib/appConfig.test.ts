import { APP_CONFIG_DEFAULTS } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';

const apiFetch = vi.fn();
const cacheLife = vi.fn();

vi.mock('next/cache', () => ({ cacheLife: (name: string) => cacheLife(name) }));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch: (...args: unknown[]) => apiFetch(...args),
}));

const { readAppConfig } = await import('./appConfig');

beforeEach(() => {
  apiFetch.mockReset();
  cacheLife.mockReset();
});

describe('readAppConfig', () => {
  it('reads the config record from the API, kept for its own life', async () => {
    const edited = { builds: { ios: { minimum: 3, recommended: 5 } } };
    apiFetch.mockImplementation(async (_path, { schema }) =>
      (await import('valibot')).parse(schema, edited),
    );

    expect(await readAppConfig()).toEqual(edited);
    expect(apiFetch).toHaveBeenCalledWith(
      '/config',
      expect.objectContaining({ schema: expect.anything() }),
    );
    expect(cacheLife).toHaveBeenCalledWith('config');
  });

  it.each([
    ['the API is unreachable', new ApiError(503)],
    ['the record fails the schema', new Error('Invalid response')],
  ])(
    'answers the code defaults when %s, so the app is never stopped by it, and asks again soon',
    async (_, error) => {
      apiFetch.mockRejectedValue(error);

      expect(await readAppConfig()).toEqual(APP_CONFIG_DEFAULTS);
      expect(cacheLife).toHaveBeenCalledWith('unavailable');
    },
  );
});
