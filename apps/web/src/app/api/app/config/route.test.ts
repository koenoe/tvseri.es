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
    expect(body).toEqual({
      settings: APP_CONFIG_DEFAULTS.settings,
      signIn: APP_CONFIG_DEFAULTS.signIn,
      welcome: {
        failed: 'Welcome didn’t load.',
        failedBody: 'Check your connection and try again.',
        later: 'Set up later',
        steps: ['services', 'watching', 'watched', 'username', 'history'],
        tryAgain: 'Try again',
      },
    });
    await expectContract('config', 'default', body);
  });

  it('answers the ways in, Apple first, each line only where it has one', async () => {
    const { signIn } = await (await config()).json();

    expect(signIn).toEqual({
      others: 'Other ways to sign in',
      title: 'Sign in',
      ways: [
        { id: 'apple', label: 'Continue with Apple' },
        { id: 'passkey', label: 'Use a passkey' },
        { id: 'google', label: 'Continue with Google' },
        {
          detail: 'We email you a code',
          id: 'code',
          label: 'Continue with email',
        },
      ],
    });
  });

  it('answers the record’s own ways in, in its order, once they are edited', async () => {
    const ways = [
      { id: 'code', label: 'Use an email code' },
      { id: 'apple', label: 'Continue with Apple' },
    ];
    stored.value = {
      builds: BUILDS,
      signIn: { others: 'More ways in', title: 'Sign in', ways },
    };

    const { signIn } = await (await config()).json();

    expect(signIn).toEqual({ others: 'More ways in', title: 'Sign in', ways });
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

    expect(body).toEqual({
      settings: edited,
      signIn: APP_CONFIG_DEFAULTS.signIn,
      welcome: {
        failed: 'Welcome didn’t load.',
        failedBody: 'Check your connection and try again.',
        later: 'Set up later',
        steps: ['services', 'watching', 'watched', 'username', 'history'],
        tryAgain: 'Try again',
      },
    });
    expect(body).not.toHaveProperty('builds');
  });

  it('still answers 426 to a build under the minimum', async () => {
    stored.value = { builds: { ios: { minimum: 2, recommended: 3 } } };

    const response = await config();

    expect(response.status).toBe(426);
    expect(await response.json()).toEqual({ error: 'UpgradeRequired' });
  });
});
