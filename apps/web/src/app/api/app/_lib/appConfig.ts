import 'server-only';

import { APP_CONFIG_DEFAULTS, type AppConfig } from '@tvseri.es/schemas';

/**
 * The native apps' config record. Its code defaults until the record's read
 * path (the API's `GET /config`, slice 1) lands, so the 426 gate already
 * ships with the first build.
 */
export function readAppConfig(): Promise<AppConfig> {
  return Promise.resolve(APP_CONFIG_DEFAULTS);
}
