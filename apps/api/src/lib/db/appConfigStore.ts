import {
  ConditionalCheckFailedException,
  type DynamoDBClient,
  GetItemCommand,
  PutItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import type { AppConfig } from '@tvseri.es/schemas';
import * as v from 'valibot';

/**
 * The native apps' config record lives in the Connections table: every reader
 * (both API functions, the sync Lambdas) already links it, and the nightly
 * scan reads only SERVICE# and SYNC# items. No TTL attribute.
 */
const APP_CONFIG_KEY = { pk: 'CONFIG#app', sk: 'CONFIG' } as const;

export type AppConfigRecord = Readonly<{
  invalid: boolean;
  updatedAt: number | null;
  value: AppConfig;
  version: number;
}>;

type AppConfigValidator = v.BaseSchema<
  unknown,
  AppConfig,
  v.BaseIssue<unknown>
>;

/** Thrown when a conditional write sees a stale `expectedVersion`. */
export class AppConfigConflictError extends Error {
  readonly expectedVersion: number;

  constructor(expectedVersion: number) {
    super(`App config conflict (expected version ${expectedVersion})`);
    this.name = 'AppConfigConflictError';
    this.expectedVersion = expectedVersion;
  }
}

/** Thrown when a write payload does not satisfy `AppConfigSchema`. */
export class AppConfigValidationError extends Error {
  readonly issues: Readonly<Record<string, ReadonlyArray<string> | undefined>>;

  constructor(
    issues: Readonly<Record<string, ReadonlyArray<string> | undefined>>,
  ) {
    super('App config validation failed');
    this.name = 'AppConfigValidationError';
    this.issues = issues;
  }
}

function isConditionalCheckFailed(error: unknown): boolean {
  return (
    error instanceof ConditionalCheckFailedException ||
    (typeof error === 'object' &&
      error !== null &&
      'name' in error &&
      error.name === 'ConditionalCheckFailedException')
  );
}

/**
 * Builds the `CONFIG#app` reader/writer from a caller-supplied schema and
 * defaults so both the Lambda (via `@tvseri.es/schemas`) and Node 24 IAM
 * scripts (via `@tvseri.es/schemas/app/config`) share one store without subpath
 * imports in `apps/api/src`.
 */
export function createAppConfigStore({
  defaults,
  schema,
}: Readonly<{
  defaults: AppConfig;
  schema: AppConfigValidator;
}>) {
  async function read(
    client: DynamoDBClient,
    tableName: string,
    options?: Readonly<{ consistentRead?: boolean }>,
  ): Promise<AppConfigRecord> {
    const { Item } = await client.send(
      new GetItemCommand({
        ConsistentRead: options?.consistentRead,
        Key: marshall(APP_CONFIG_KEY),
        TableName: tableName,
      }),
    );

    if (!Item) {
      return {
        invalid: false,
        updatedAt: null,
        value: defaults,
        version: 0,
      };
    }

    const raw = unmarshall(Item);
    const version =
      typeof raw.version === 'number' &&
      Number.isSafeInteger(raw.version) &&
      raw.version >= 0
        ? raw.version
        : 1;
    const updatedAt = typeof raw.updatedAt === 'number' ? raw.updatedAt : null;

    const parsed = v.safeParse(schema, raw.value);
    if (!parsed.success) {
      console.error('APP CONFIG INVALID: answering the code defaults');
      return {
        invalid: true,
        updatedAt,
        value: defaults,
        version,
      };
    }

    return {
      invalid: false,
      updatedAt,
      value: parsed.output,
      version,
    };
  }

  async function write(
    client: DynamoDBClient,
    tableName: string,
    input: Readonly<{ expectedVersion: number; now?: number; value: unknown }>,
  ): Promise<AppConfigRecord> {
    const parsed = v.safeParse(schema, input.value);
    if (!parsed.success) {
      const flattened = v.flatten(parsed.issues);
      throw new AppConfigValidationError({
        ...(flattened.nested ?? {}),
        ...(flattened.root ? { _root: flattened.root } : {}),
      });
    }

    const nextVersion = input.expectedVersion + 1;
    const updatedAt = input.now ?? Date.now();
    const isFirstWrite = input.expectedVersion === 0;

    try {
      await client.send(
        new PutItemCommand({
          ConditionExpression: isFirstWrite
            ? 'attribute_not_exists(pk)'
            : 'attribute_exists(pk) AND version = :expected',
          ExpressionAttributeValues: isFirstWrite
            ? undefined
            : marshall({ ':expected': input.expectedVersion }),
          Item: marshall({
            ...APP_CONFIG_KEY,
            updatedAt,
            value: parsed.output,
            version: nextVersion,
          }),
          TableName: tableName,
        }),
      );
    } catch (error) {
      if (isConditionalCheckFailed(error)) {
        throw new AppConfigConflictError(input.expectedVersion);
      }
      throw error;
    }

    return {
      invalid: false,
      updatedAt,
      value: parsed.output,
      version: nextVersion,
    };
  }

  return { read, write } as const;
}
