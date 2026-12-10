import { APP_CONFIG_DEFAULTS, AppConfigSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { appRequest } from '../_lib/testing/appCall';
import { expectContract } from '../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));

/** The record as `readAppConfig` hands it on: through the schema */
const stored = vi.hoisted(() => ({ value: {} as unknown }));
vi.mock('../_lib/appConfig', () => ({
  readAppConfig: async () => v.parse(AppConfigSchema, stored.value),
}));

const { GET } = await import('./route');

const BUILDS = { ios: { minimum: 1, recommended: 3 } };

const config = (viewer: string | null = null) =>
  GET(appRequest('/config', { viewer }), undefined);

beforeEach(() => {
  stored.value = { builds: BUILDS };
});

describe('GET /api/app/config', () => {
  it('answers the default rows while the record has none, kept briefly at the CDN', async () => {
    const response = await config();

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe(
      'public, s-maxage=300, stale-while-revalidate=300',
    );
    expect(response.headers.get('vary')).toBe(
      'x-client-platform, x-client-version',
    );
    expect(response.headers.get('etag')).toMatch(/^W\/"[\w-]+"$/);
    const body = await response.json();
    expect(body).toEqual({ settings: APP_CONFIG_DEFAULTS.settings });
    await expectContract('config', 'default', body);
  });

  it('answers the record’s own copy once it is edited, never its build gate', async () => {
    const edited = {
      webLinks: [
        {
          id: 'export',
          path: '/settings/data',
          subtitle: 'Everything you’ve tracked, as a file',
          title: 'Export',
        },
      ],
    };
    stored.value = { builds: BUILDS, settings: edited };

    const body = await (await config()).json();

    expect(body).toEqual({ settings: edited });
    expect(body).not.toHaveProperty('builds');
  });

  it('still answers 426 to a build under the minimum', async () => {
    stored.value = { builds: { ios: { minimum: 2, recommended: 3 } } };

    const response = await config();

    expect(response.status).toBe(426);
    expect(await response.json()).toEqual({ error: 'UpgradeRequired' });
  });
});
