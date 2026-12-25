import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';

import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { APP_CONTRACT, CONTRACT_DIR } from './_lib/testing/contract';

/**
 * `contract/` is what the native apps decode in their own tests:
 * - `app/<endpoint>/<case>.json`: real answers, written by the handlers'
 *   tests (`expectContract`);
 * - `app-future/<endpoint>/<case>.json`: hand-written answers from a later
 *   server, with keys or enum values today's schema doesn't know. They must
 *   fail the strict schema here (so they really are new) and must decode in
 *   the app (so an old build survives an additive change).
 */

type Case = Readonly<{ endpoint: string; file: string }>;

function casesIn(folder: string): ReadonlyArray<Case> {
  const root = path.join(CONTRACT_DIR, folder);
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) =>
      readdirSync(path.join(root, entry.name))
        .filter((name) => name.endsWith('.json'))
        .map((name) => ({
          endpoint: entry.name,
          file: path.join(root, entry.name, name),
        })),
    );
}

const schemaOf = (endpoint: string) =>
  Object.hasOwn(APP_CONTRACT, endpoint)
    ? APP_CONTRACT[endpoint as keyof typeof APP_CONTRACT]
    : undefined;

const read = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'));
const label = ({ file }: Case) => path.relative(CONTRACT_DIR, file);

/**
 * Endpoints born after the owner's 16 Dec 2026 rule: no old builds to keep
 * until the app is in the App Store, so no future cases for them
 */
const NO_OLD_BUILDS: ReadonlySet<string> = new Set([
  'connection-detail',
  'connection-review',
  'connection-review-dismiss',
  'connection-review-dismiss-all',
  'connection-review-resolve',
  'plex',
  'plex-url',
  'plex-write',
  'welcome-history',
  'connections',
  'connections-disconnect',
  'connections-link',
  'connections-sync',
  'notifications',
  'notifications-saved',
]);

const current = casesIn('app');
const future = casesIn('app-future');

/**
 * What only a newer server can cause: a key it added (a strict object
 * expects `never` there; a missing key names itself instead) or an enum
 * value it added
 */
const isAdditive = (issue: v.BaseIssue<unknown>) =>
  issue.type === 'picklist' ||
  (issue.type === 'strict_object' && issue.expected === 'never');

describe('contract/app', () => {
  it.each(current.map((c) => [label(c), c] as const))(
    '%s parses against its endpoint’s schema',
    (_, { endpoint, file }) => {
      const schema = schemaOf(endpoint);
      expect(schema, `no schema for contract/app/${endpoint}`).toBeDefined();
      if (schema) {
        expect(v.safeParse(schema, read(file)).issues).toBeUndefined();
      }
    },
  );

  it('has a future case for every endpoint', () => {
    const endpoints = new Set(current.map(({ endpoint }) => endpoint));
    const covered = new Set(future.map(({ endpoint }) => endpoint));
    expect(
      [...endpoints].filter((e) => !covered.has(e) && !NO_OLD_BUILDS.has(e)),
    ).toEqual([]);
  });
});

describe('contract/app-future', () => {
  it.each(future.map((c) => [label(c), c] as const))(
    '%s fails the strict schema, only for what is new',
    (_, { endpoint, file }) => {
      const schema = schemaOf(endpoint);
      expect(
        schema,
        `no schema for contract/app-future/${endpoint}`,
      ).toBeDefined();
      if (!schema) {
        return;
      }
      const { issues } = v.safeParse(schema, read(file));
      expect(issues).toBeDefined();
      expect((issues ?? []).filter((issue) => !isAdditive(issue))).toEqual([]);
    },
  );
});

describe('the iOS demo (`apps/ios/App/Debug`)', () => {
  const root = path.join(CONTRACT_DIR, '../apps/ios/App/Debug');
  const swift = readdirSync(root)
    .filter((name) => name.endsWith('.swift'))
    .map((name) => ({
      name,
      text: readFileSync(path.join(root, name), 'utf8'),
    }));

  it('asks only for fixtures that exist (`DemoContract.answer`)', () => {
    const asked = swift.flatMap(({ text }) =>
      [...text.matchAll(/DemoContract\.answer\("([^"\\]+)"\)/g)].map(
        ([, name]) => `app/${name}.json`,
      ),
    );
    expect(asked.length).toBeGreaterThan(0);
    const known = new Set(current.map(label));
    expect(asked.filter((name) => !known.has(name))).toEqual([]);
  });

  it('pastes no fixture into Swift, where it would go stale unseen', () => {
    const fixtures = current.map((c) => ({
      json: read(c.file),
      name: label(c),
    }));
    const pasted = swift.flatMap(({ name, text }) =>
      [...text.matchAll(/#"""\n([\s\S]*?)\n\s*"""#/g)].flatMap(([, json]) => {
        try {
          const literal: unknown = JSON.parse(json ?? '');
          const fixture = fixtures.find((f) =>
            isDeepStrictEqual(f.json, literal),
          );
          return fixture ? [`${name} holds ${fixture.name}`] : [];
        } catch {
          return []; // built with interpolation, so no copy
        }
      }),
    );
    expect(pasted).toEqual([]);
  });
});
