import { APP_CONFIG_DEFAULTS, AppConfigSchema } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import {
  AppConfigConflictError,
  AppConfigValidationError,
  createAppConfigStore,
} from '@/lib/db/appConfigStore';
import client from '@/lib/db/client';

import { db } from './db';
import { request } from './request';

const store = createAppConfigStore({
  defaults: APP_CONFIG_DEFAULTS,
  schema: AppConfigSchema,
});

/**
 * The native apps' config record, read by the web's `/api/app/*` (the
 * build gate): its code defaults until the record is edited via IAM
 */

/** A record as read back: a builds-only one gets the default settings, integrity mode and ways in */
const read = (builds: unknown) => ({
  builds,
  connections: APP_CONFIG_DEFAULTS.connections,
  integrity: APP_CONFIG_DEFAULTS.integrity,
  settings: APP_CONFIG_DEFAULTS.settings,
  signIn: APP_CONFIG_DEFAULTS.signIn,
});

const EDITED_LINK = {
  id: 'import',
  path: '/settings/import',
  subtitle: 'Your watch history, from a CSV file',
  title: 'Import',
};

const saved = (value: unknown, version = 1) =>
  db.seed('Connections', [
    { pk: 'CONFIG#app', sk: 'CONFIG', updatedAt: 1, value, version },
  ]);

describe('GET /config', () => {
  it('answers the code defaults until the record is edited, cached forever at CloudFront', async () => {
    const response = await request('/config');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(APP_CONFIG_DEFAULTS);
    expect(response.headers.get('cache-control')).toBe(
      'public, max-age=0, s-maxage=31536000, stale-while-revalidate=86400, stale-if-error=86400',
    );
  });

  it('answers a record saved before settings existed with its own builds and the default settings', async () => {
    saved({ builds: { ios: { minimum: 3, recommended: 5 } } });

    expect(await (await request('/config')).json()).toEqual(
      read({ ios: { minimum: 3, recommended: 5 } }),
    );
  });

  it('answers the edited settings', async () => {
    const edited = {
      builds: { ios: { minimum: 3, recommended: 5 } },
      settings: { webLinks: [EDITED_LINK] },
    };
    saved(edited);

    expect(await (await request('/config')).json()).toEqual({
      ...edited,
      connections: APP_CONFIG_DEFAULTS.connections,
      integrity: APP_CONFIG_DEFAULTS.integrity,
      signIn: APP_CONFIG_DEFAULTS.signIn,
    });
  });

  it('answers the integrity mode the owner switched to', async () => {
    saved({
      builds: { ios: { minimum: 3, recommended: 5 } },
      integrity: { mode: 'enforce' },
    });

    expect((await (await request('/config')).json()).integrity).toEqual({
      mode: 'enforce',
    });
  });

  it('keeps fields a newer writer saved out of the answer, and still reads it', async () => {
    saved({
      builds: {
        android: { minimum: 1, recommended: 1 },
        ios: { minimum: 2, recommended: 2 },
      },
      flags: { x: true },
    });

    expect(await (await request('/config')).json()).toEqual(
      read({ ios: { minimum: 2, recommended: 2 } }),
    );
  });

  it('answers the code defaults when the record is broken, so the apps never stop on it', async () => {
    saved({ builds: { ios: { minimum: 5, recommended: 2 } } });

    expect(await (await request('/config')).json()).toEqual(
      APP_CONFIG_DEFAULTS,
    );
  });
});

describe('appConfigStore', () => {
  it('returns version 0 defaults on an empty table and writes version 1', async () => {
    const initial = await store.read(client, 'Connections', {
      consistentRead: true,
    });
    expect(initial).toEqual({
      invalid: false,
      updatedAt: null,
      value: APP_CONFIG_DEFAULTS,
      version: 0,
    });

    const written = await store.write(client, 'Connections', {
      expectedVersion: 0,
      now: 1_000,
      value: { builds: { ios: { minimum: 10, recommended: 12 } } },
    });
    expect(written).toEqual({
      invalid: false,
      updatedAt: 1_000,
      value: read({ ios: { minimum: 10, recommended: 12 } }),
      version: 1,
    });

    await expect(
      store.read(client, 'Connections', { consistentRead: true }),
    ).resolves.toEqual(written);
  });

  it('rejects first write when an item already exists', async () => {
    saved({ builds: { ios: { minimum: 2, recommended: 2 } } }, 1);

    await expect(
      store.write(client, 'Connections', {
        expectedVersion: 0,
        value: { builds: { ios: { minimum: 3, recommended: 3 } } },
      }),
    ).rejects.toBeInstanceOf(AppConfigConflictError);
  });

  it('increments version on update and rejects stale expectedVersion', async () => {
    saved({ builds: { ios: { minimum: 2, recommended: 3 } } }, 1);

    const updated = await store.write(client, 'Connections', {
      expectedVersion: 1,
      now: 2_000,
      value: { builds: { ios: { minimum: 4, recommended: 5 } } },
    });
    expect(updated.version).toBe(2);

    await expect(
      store.write(client, 'Connections', {
        expectedVersion: 1,
        now: 3_000,
        value: { builds: { ios: { minimum: 6, recommended: 6 } } },
      }),
    ).rejects.toBeInstanceOf(AppConfigConflictError);
  });

  it('keeps stored version when invalid so a repair write succeeds', async () => {
    saved({ builds: { ios: { minimum: 5, recommended: 2 } } }, 3);

    const broken = await store.read(client, 'Connections');
    expect(broken).toEqual({
      invalid: true,
      updatedAt: 1,
      value: APP_CONFIG_DEFAULTS,
      version: 3,
    });

    const repaired = await store.write(client, 'Connections', {
      expectedVersion: broken.version,
      now: 4_000,
      value: { builds: { ios: { minimum: 5, recommended: 5 } } },
    });
    expect(repaired.version).toBe(4);
  });

  it('rejects invalid payloads without mutating DynamoDB', async () => {
    saved({ builds: { ios: { minimum: 2, recommended: 2 } } }, 1);

    await expect(
      store.write(client, 'Connections', {
        expectedVersion: 1,
        value: { builds: { ios: { minimum: 5, recommended: 2 } } },
      }),
    ).rejects.toBeInstanceOf(AppConfigValidationError);

    const current = await store.read(client, 'Connections');
    expect(current.version).toBe(1);
    expect(current.value).toEqual(
      read({ ios: { minimum: 2, recommended: 2 } }),
    );
  });

  it.each(['https://evil.example/import', '//evil.example', 'settings/import'])(
    'refuses a web link to %j: the app opens only our own site',
    async (path) => {
      saved({ builds: { ios: { minimum: 2, recommended: 2 } } }, 1);

      await expect(
        store.write(client, 'Connections', {
          expectedVersion: 1,
          value: {
            builds: { ios: { minimum: 2, recommended: 2 } },
            settings: { webLinks: [{ ...EDITED_LINK, path }] },
          },
        }),
      ).rejects.toBeInstanceOf(AppConfigValidationError);
      expect((await store.read(client, 'Connections')).version).toBe(1);
    },
  );
});
