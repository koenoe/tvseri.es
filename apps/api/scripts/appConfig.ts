import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { stdin as input, stdout as output } from 'node:process';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import {
  CloudFrontClient,
  CreateInvalidationCommand,
  paginateListDistributions,
} from '@aws-sdk/client-cloudfront';
import { DynamoDBClient, paginateListTables } from '@aws-sdk/client-dynamodb';
import {
  APP_CONFIG_DEFAULTS,
  AppConfigSchema,
} from '@tvseri.es/schemas/app/config';
import * as v from 'valibot';

import { createAppConfigStore } from '../src/lib/db/appConfigStore.ts';

const store = createAppConfigStore({
  defaults: APP_CONFIG_DEFAULTS,
  schema: AppConfigSchema,
});

type Command = 'get' | 'edit' | 'purge';

type CliOptions = Readonly<{
  command: Command;
  distribution?: string;
  noInvalidate: boolean;
  profile: string;
  region: string;
  stage: string;
  table?: string;
  yes: boolean;
}>;

const USAGE = `Usage:
  pnpm app-config get [--stage <stage>] [--profile <name>] [--region <region>] [--table <name>]
  pnpm app-config edit --stage <stage> [--profile <name>] [--region <region>] [--table <name>] [--distribution <id>] [--no-invalidate] [--yes]
  pnpm app-config purge --stage <stage> [--profile <name>] [--distribution <id>]

Options:
  --stage <stage>         Target SST stage (defaults to "production" on get; required on edit and purge)
  --profile <name>        AWS profile (defaults to AWS_PROFILE, tvseries-production, or tvseries-dev)
  --region <region>       DynamoDB region (defaults to AWS_REGION or "eu-west-2")
  --table <name>          Override DynamoDB Connections table name
  --distribution <id>     Override CloudFront distribution ID for ApiRouter
  --no-invalidate         Skip CloudFront /config invalidation after write
  --yes                   Skip interactive confirmation prompt on edit
  -h, --help              Show this help message
`;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseCli(argv: ReadonlyArray<string>): CliOptions | 'help' {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    args: [...argv],
    options: {
      distribution: { type: 'string' },
      help: { short: 'h', type: 'boolean' },
      'no-invalidate': { default: false, type: 'boolean' },
      profile: { type: 'string' },
      region: { type: 'string' },
      stage: { type: 'string' },
      table: { type: 'string' },
      yes: { default: false, type: 'boolean' },
    },
  });

  if (values.help || positionals.length === 0) {
    return 'help';
  }

  const command = positionals[0];
  if (command !== 'get' && command !== 'edit' && command !== 'purge') {
    throw new Error(
      `Unknown command "${command}". Expected "get", "edit" or "purge".`,
    );
  }

  const stage = values.stage ?? (command === 'get' ? 'production' : undefined);
  if (!stage) {
    throw new Error(
      `--stage <stage> is required for "${command}" (e.g. --stage production).`,
    );
  }

  const profile =
    values.profile ??
    process.env.AWS_PROFILE ??
    (stage === 'production' ? 'tvseries-production' : 'tvseries-dev');
  const region = values.region ?? process.env.AWS_REGION ?? 'eu-west-2';

  return {
    command,
    distribution: values.distribution,
    noInvalidate: values['no-invalidate'],
    profile,
    region,
    stage,
    table: values.table,
    yes: values.yes,
  };
}

async function resolveConnectionsTable(
  client: DynamoDBClient,
  stage: string,
  override?: string,
): Promise<string> {
  if (override) {
    return override;
  }

  const pattern = new RegExp(
    `^tvseries-${escapeRegExp(stage)}-ConnectionsTable-`,
  );
  const matches: string[] = [];

  for await (const page of paginateListTables({ client }, {})) {
    for (const name of page.TableNames ?? []) {
      if (pattern.test(name)) {
        matches.push(name);
      }
    }
  }

  const [match, extra] = matches;
  if (!match) {
    throw new Error(
      `No DynamoDB table matching ${pattern.source} found. Pass --table <name> explicitly.`,
    );
  }
  if (extra) {
    throw new Error(
      `Multiple DynamoDB tables matched (${matches.join(', ')}). Pass --table <name> explicitly.`,
    );
  }

  return match;
}

async function resolveApiDistribution(
  client: CloudFrontClient,
  stage: string,
  override?: string,
): Promise<string> {
  if (override) {
    return override;
  }

  const domain =
    stage === 'production' ? 'api.tvseri.es' : `api.${stage}.dev.tvseri.es`;
  const matches: string[] = [];

  for await (const page of paginateListDistributions({ client }, {})) {
    for (const dist of page.DistributionList?.Items ?? []) {
      if (dist.Id && dist.Aliases?.Items?.includes(domain)) {
        matches.push(dist.Id);
      }
    }
  }

  const [match, extra] = matches;
  if (!match) {
    throw new Error(
      `No CloudFront distribution found with alias "${domain}". Pass --distribution <id> explicitly.`,
    );
  }
  if (extra) {
    throw new Error(
      `Multiple CloudFront distributions matched "${domain}" (${matches.join(', ')}). Pass --distribution <id> explicitly.`,
    );
  }

  return match;
}

async function confirmWrite(
  stage: string,
  tableName: string,
  nextVersion: number,
  invalidate: boolean,
): Promise<boolean> {
  const rl = createInterface({ input, output });
  try {
    const suffix = invalidate ? ' and purge CloudFront /config' : '';
    const answer = await rl.question(
      `Save to ${stage} (${tableName}) as version ${nextVersion}${suffix}? [y/N] `,
    );
    return /^y(?:es)?$/i.test(answer.trim());
  } finally {
    rl.close();
  }
}

/**
 * Drops the API's CDN copy of `/config` (kept a year, `CACHE_LIFE.configOrigin`):
 * after a save, or alone (`purge`) when a save's purge failed or was skipped
 */
async function purgeConfig(
  cf: CloudFrontClient,
  distributionId: string,
  reference: string,
): Promise<void> {
  const response = await cf.send(
    new CreateInvalidationCommand({
      DistributionId: distributionId,
      InvalidationBatch: {
        CallerReference: `app-config-${reference}-${Date.now()}`,
        Paths: {
          Items: ['/config'],
          Quantity: 1,
        },
      },
    }),
  );
  console.log(
    `Created CloudFront invalidation ${response.Invalidation?.Id ?? 'unknown'} on ${distributionId} for /config.`,
  );
  console.log(
    'Note: the build gate (readAppConfig) refreshes within 5 minutes and the apps’ copy (/api/app/config) usually within 10, 20 at worst (CACHE_LIFE.config, twice).',
  );
}

async function runPurge(
  cf: CloudFrontClient,
  options: CliOptions,
): Promise<void> {
  const distributionId = await resolveApiDistribution(
    cf,
    options.stage,
    options.distribution,
  );
  await purgeConfig(cf, distributionId, 'purge');
}

async function runGet(ddb: DynamoDBClient, options: CliOptions): Promise<void> {
  const tableName = await resolveConnectionsTable(
    ddb,
    options.stage,
    options.table,
  );
  const record = await store.read(ddb, tableName, {
    consistentRead: true,
  });

  console.log(`stage:      ${options.stage}`);
  console.log(`table:      ${tableName}`);
  console.log(`version:    ${record.version}`);
  console.log(
    `updatedAt:  ${record.updatedAt ? new Date(record.updatedAt).toISOString() : 'never'}`,
  );
  if (record.invalid) {
    console.warn(
      'warning:    stored record failed AppConfigSchema; showing code defaults',
    );
  }
  console.log(JSON.stringify(record.value, null, 2));
}

async function runEdit(
  ddb: DynamoDBClient,
  cf: CloudFrontClient,
  options: CliOptions,
): Promise<void> {
  const tableName = await resolveConnectionsTable(
    ddb,
    options.stage,
    options.table,
  );
  const distributionId = options.noInvalidate
    ? undefined
    : await resolveApiDistribution(cf, options.stage, options.distribution);

  const record = await store.read(ddb, tableName, {
    consistentRead: true,
  });

  const tempDir = mkdtempSync(path.join(tmpdir(), 'tvseries-app-config-'));
  const tempFile = path.join(tempDir, `${options.stage}.json`);
  const beforeJson = `${JSON.stringify(record.value, null, 2)}\n`;
  writeFileSync(tempFile, beforeJson, 'utf8');

  let editedRaw: string;
  try {
    const editorCommand = (
      process.env.VISUAL ||
      process.env.EDITOR ||
      'vi'
    ).trim();
    const [cmd, ...args] = editorCommand.split(/\s+/);
    if (!cmd) {
      throw new Error('No editor configured in VISUAL or EDITOR.');
    }
    const result = spawnSync(cmd, [...args, tempFile], { stdio: 'inherit' });
    if (result.error) {
      throw result.error;
    }
    if (result.status !== 0) {
      throw new Error(
        `Editor exited with status ${result.status ?? 'unknown'}.`,
      );
    }
    editedRaw = readFileSync(tempFile, 'utf8');
  } finally {
    rmSync(tempDir, { force: true, recursive: true });
  }

  let editedValue: unknown;
  try {
    editedValue = JSON.parse(editedRaw);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Invalid JSON: ${message}`);
    process.exitCode = 1;
    return;
  }

  const parsed = v.safeParse(AppConfigSchema, editedValue);
  if (!parsed.success) {
    console.error('Validation failed against AppConfigSchema:');
    console.error(JSON.stringify(v.flatten(parsed.issues), null, 2));
    process.exitCode = 1;
    return;
  }

  if (
    !record.invalid &&
    JSON.stringify(parsed.output) === JSON.stringify(record.value)
  ) {
    // A rerun after a failed or skipped purge lands here: say how to purge
    console.log(
      `No changes. To drop the CDN's /config copy anyway: pnpm app-config purge --stage ${options.stage}`,
    );
    return;
  }

  const nextVersion = record.version + 1;
  console.log('\nCurrent config:');
  console.log(JSON.stringify(record.value, null, 2));
  console.log('\nNew config:');
  console.log(JSON.stringify(parsed.output, null, 2));
  console.log('');

  if (!options.yes) {
    const confirmed = await confirmWrite(
      options.stage,
      tableName,
      nextVersion,
      Boolean(distributionId),
    );
    if (!confirmed) {
      console.log('Cancelled.');
      return;
    }
  }

  const written = await store.write(ddb, tableName, {
    expectedVersion: record.version,
    value: parsed.output,
  });
  console.log(
    `Saved version ${written.version} to ${tableName} (${new Date(written.updatedAt ?? Date.now()).toISOString()}).`,
  );

  if (distributionId) {
    await purgeConfig(cf, distributionId, String(written.version));
  }
}

async function main(): Promise<void> {
  const parsed = parseCli(process.argv.slice(2));
  if (parsed === 'help') {
    console.log(USAGE);
    return;
  }

  process.env.AWS_PROFILE = parsed.profile;

  const ddb = new DynamoDBClient({ region: parsed.region });
  const cf = new CloudFrontClient({ region: 'us-east-1' });

  if (parsed.command === 'get') {
    await runGet(ddb, parsed);
    return;
  }
  if (parsed.command === 'purge') {
    await runPurge(cf, parsed);
    return;
  }

  await runEdit(ddb, cf, parsed);
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
});
