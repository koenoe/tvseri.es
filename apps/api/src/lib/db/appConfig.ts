import { GetItemCommand } from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import {
  APP_CONFIG_DEFAULTS,
  type AppConfig,
  AppConfigSchema,
} from '@tvseri.es/schemas';
import { Resource } from 'sst';
import * as v from 'valibot';

import client from './client';

/**
 * The native apps' config record lives in the Connections table: every
 * reader (both API functions, the sync Lambdas) already links it, and the
 * nightly scan reads only SERVICE# and SYNC# items. No TTL attribute.
 */
const KEY = { pk: 'CONFIG#app', sk: 'CONFIG' } as const;

/**
 * The record as stored, through `AppConfigSchema`: the code defaults until
 * it is edited, and also when it doesn't pass the schema, so a bad edit
 * never stops the apps (it is logged). Fields a newer dashboard wrote are
 * dropped from the answer.
 */
export async function readAppConfig(): Promise<AppConfig> {
  const { Item } = await client.send(
    new GetItemCommand({
      Key: marshall(KEY),
      TableName: Resource.Connections.name,
    }),
  );
  if (!Item) {
    return APP_CONFIG_DEFAULTS;
  }

  const parsed = v.safeParse(AppConfigSchema, unmarshall(Item).value);
  if (!parsed.success) {
    console.error('APP CONFIG INVALID: answering the code defaults');
    return APP_CONFIG_DEFAULTS;
  }
  return parsed.output;
}
