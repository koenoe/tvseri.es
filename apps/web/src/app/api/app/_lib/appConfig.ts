import 'server-only';

import {
  APP_CONFIG_DEFAULTS,
  type AppConfig,
  AppConfigSchema,
} from '@tvseri.es/schemas';
import { cacheLife } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';

import { apiFetch } from '@/lib/api/client';

/**
 * The native apps' config record (the API's `GET /config`), kept for its
 * own life (`config`), since `appRoute` reads it on every request. When the
 * API can't answer or the record fails the schema it is the code defaults,
 * kept only for an outage's life: a config read never stops the app.
 */
export async function readAppConfig(): Promise<AppConfig> {
  'use cache';
  try {
    const config = await apiFetch('/config', { schema: AppConfigSchema });
    cacheLife('config');
    return config;
  } catch (error) {
    unstable_rethrow(error);
    cacheLife('unavailable');
    return APP_CONFIG_DEFAULTS;
  }
}
