import {
  APP_CONFIG_DEFAULTS,
  type AppConfig,
  AppConfigSchema,
} from '@tvseri.es/schemas';
import { Resource } from 'sst';

import { createAppConfigStore } from './appConfigStore';
import client from './client';

const store = createAppConfigStore({
  defaults: APP_CONFIG_DEFAULTS,
  schema: AppConfigSchema,
});

/**
 * The record as stored, through `AppConfigSchema`: the code defaults until
 * it is edited, and also when it doesn't pass the schema, so a bad edit
 * never stops the apps (it is logged). Fields a newer writer saves are
 * dropped from the answer.
 */
export async function readAppConfig(): Promise<AppConfig> {
  const record = await store.read(client, Resource.Connections.name);
  return record.value;
}
