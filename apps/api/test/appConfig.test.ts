import { APP_CONFIG_DEFAULTS } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { db } from './db';
import { request } from './request';

/**
 * The native apps' config record, read by the web's `/api/app/*` (the
 * build gate): its code defaults until the dashboard edits the record
 */

const saved = (value: unknown) =>
  db.seed('Connections', [
    { pk: 'CONFIG#app', sk: 'CONFIG', updatedAt: 1, value, version: 1 },
  ]);

describe('GET /config', () => {
  it('answers the code defaults until the record is edited, cached a minute', async () => {
    const response = await request('/config');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(APP_CONFIG_DEFAULTS);
    expect(response.headers.get('cache-control')).toBe(
      'public, max-age=300, s-maxage=60, stale-while-revalidate=300, stale-if-error=300',
    );
  });

  it('answers the edited record', async () => {
    saved({ builds: { ios: { minimum: 3, recommended: 5 } } });

    expect(await (await request('/config')).json()).toEqual({
      builds: { ios: { minimum: 3, recommended: 5 } },
    });
  });

  it('keeps fields a newer dashboard wrote out of the answer, and still reads it', async () => {
    saved({
      builds: {
        android: { minimum: 1, recommended: 1 },
        ios: { minimum: 2, recommended: 2 },
      },
      flags: { x: true },
    });

    expect(await (await request('/config')).json()).toEqual({
      builds: { ios: { minimum: 2, recommended: 2 } },
    });
  });

  it('answers the code defaults when the record is broken, so the apps never stop on it', async () => {
    saved({ builds: { ios: { minimum: 5, recommended: 2 } } });

    expect(await (await request('/config')).json()).toEqual(
      APP_CONFIG_DEFAULTS,
    );
  });
});
