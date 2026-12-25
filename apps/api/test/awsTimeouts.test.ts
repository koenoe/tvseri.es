import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { awsHttpOptions } from '@tvseri.es/constants';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(import.meta.dirname, '../src');

const sourceFiles = (dir: string): ReadonlyArray<string> =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return sourceFiles(full);
    }
    return entry.name.endsWith('.ts') && !entry.name.includes('.test.')
      ? [full]
      : [];
  });

/** Every client the API builds, with its constructor's arguments: AWS's, and Apple's for push */
const clients = sourceFiles(SRC).flatMap((file) =>
  [...readFileSync(file, 'utf8').matchAll(/new (\w+Client)\(([^)]*\))?/g)].map(
    (match) => ({
      args: match[2] ?? '',
      file: path.relative(SRC, file),
      name: match[1],
    }),
  ),
);

/** The SDK's default attempts (a timeout is retried as transient) */
const SDK_ATTEMPTS = 3;
/** The API's request timeout, as app.ts sets it */
const API_REQUEST_TIMEOUT_MS = Number(
  /app\.use\(timeout\(([\d_]+)\)\)/
    .exec(readFileSync(path.join(SRC, 'app.ts'), 'utf8'))?.[1]
    ?.replaceAll('_', ''),
);

describe('calls to AWS and Apple are bounded', () => {
  it('every client the API builds times out its requests', () => {
    expect(clients.length).toBeGreaterThan(3);
    for (const client of clients) {
      expect(client.args, `${client.name} in ${client.file}`).toMatch(
        client.name === 'ApnsClient'
          ? /requestTimeout: TIMEOUT_MS/
          : /requestHandler: awsHttpOptions\(/,
      );
    }
  });

  it("a hung Cache-table call fails inside the API's request timeout", () => {
    expect(API_REQUEST_TIMEOUT_MS).toBeGreaterThan(0);
    // The Cache-table client takes the default timeouts checked below
    expect(
      clients.find(
        (client) => client.file === path.join('lib', 'db', 'client.ts'),
      )?.args,
    ).toMatch(/requestHandler: awsHttpOptions\(\)/);
    const options = awsHttpOptions();
    expect(options.throwOnRequestTimeout).toBe(true);
    // Connecting is inside requestTimeout; every attempt can time out
    expect(SDK_ATTEMPTS * options.requestTimeout).toBeLessThan(
      API_REQUEST_TIMEOUT_MS,
    );
    expect(options.connectionTimeout).toBeLessThanOrEqual(
      options.requestTimeout,
    );
  });
});
