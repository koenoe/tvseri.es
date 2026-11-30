import { readFileSync } from 'node:fs';
import path from 'node:path';

import { CACHE_LIFE, type CacheLifeProfile } from '@tvseri.es/constants';
import fc from 'fast-check';
import { cacheLife } from 'next/cache';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';
import { sourceFiles } from '@/test/sourceFiles';

import { acrossCacheBoundary } from './testing/cacheBoundary';
import { cacheLifeFor, isStandIn, isUnavailable, tryApi } from './unavailable';

vi.mock('next/cache', () => ({ cacheLife: vi.fn() }));

fc.configureGlobal({ numRuns: 200, seed: 20261130 });

const SRC = path.resolve(import.meta.dirname, '../..');

/** What an API read can throw */
const failure = fc.oneof(
  fc
    .record({
      code: fc.constantFrom(
        undefined,
        'ApiTimeout',
        'ApiInvalidResponse',
        'NotFound',
      ),
      status: fc.oneof(
        fc.constantFrom(0, 200, 400, 401, 403, 404, 409, 429, 500, 502, 503),
        fc.integer({ max: 599, min: 100 }),
      ),
    })
    .map(({ code, status }) => new ApiError(status, code)),
  fc.string().map((message) => new TypeError(message)),
  fc.string().map((message) => new Error(message)),
);

describe('tryApi', () => {
  it('turns only an outage (no response, 429, 5xx) into Unavailable and rethrows the rest as is', async () => {
    await fc.assert(
      fc.asyncProperty(failure, async (error) => {
        const outcome = await tryApi(() => Promise.reject(error)).then(
          (value) => ({ value }),
          (thrown: unknown) => ({ thrown }),
        );
        const outage =
          error instanceof ApiError &&
          (error.status === 0 || error.status === 429 || error.status >= 500);
        if (outage) {
          expect('value' in outcome && isUnavailable(outcome.value)).toBe(true);
        } else {
          expect(outcome).toEqual({ thrown: error });
          expect('thrown' in outcome && outcome.thrown).toBe(error);
        }
      }),
    );
  });

  it("an outage is only seen inside the read's own cached scope", async () => {
    await fc.assert(
      fc.asyncProperty(failure, async (error) => {
        const read = () => Promise.reject(error);
        // Inside: the loader's answer crosses the boundary as a copy
        const inside = await acrossCacheBoundary(() => tryApi(read))().then(
          (value) => isUnavailable(value),
          () => false,
        );
        // Around a cached loader: its ApiError arrives as a plain Error
        const around = await tryApi(acrossCacheBoundary(read)).then(
          (value) => isUnavailable(value),
          () => false,
        );
        expect(around).toBe(false);
        expect(inside).toBe(
          error instanceof ApiError &&
            (error.status === 0 || error.status >= 500 || error.status === 429),
        );
      }),
    );
  });

  /** Functions whose body starts with `'use cache'`, by name */
  const cachedLoaders = new Set(
    sourceFiles(SRC).flatMap((file) =>
      [
        ...readFileSync(file, 'utf8').matchAll(
          /(?:function\s+(\w+)|const\s+(\w+)\s*=\s*async)[^{]*\{\s*['"]use cache['"]/g,
        ),
      ].map((match) => match[1] ?? match[2] ?? ''),
    ),
  );

  it('never wraps a call to a cached loader', () => {
    expect(cachedLoaders.size).toBeGreaterThan(20);
    const wrapped = sourceFiles(SRC).flatMap((file) =>
      [
        ...readFileSync(file, 'utf8').matchAll(
          /tryApi\(\s*(?:(?:async\s*)?\(\)\s*=>\s*(?:await\s+)?)?(\w+)/g,
        ),
      ]
        .map((match) => match[1] ?? '')
        .filter((callee) => cachedLoaders.has(callee))
        .map((callee) => `${path.relative(SRC, file)}: ${callee}`),
    );
    expect(wrapped).toEqual([]);
  });
});

describe('isUnavailable', () => {
  it('matches the one-key marker only, however the value was copied', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.jsonValue({ maxDepth: 2 }),
          fc.record(
            { unavailable: fc.jsonValue({ maxDepth: 1 }) },
            { requiredKeys: [] },
          ),
          fc.record({
            extra: fc.jsonValue({ maxDepth: 1 }),
            unavailable: fc.constant(true),
          }),
          fc.constant({ unavailable: true }),
        ),
        (value) => {
          const marker =
            typeof value === 'object' &&
            value !== null &&
            !Array.isArray(value) &&
            Object.keys(value).length === 1 &&
            (value as Readonly<Record<string, unknown>>).unavailable === true;
          expect(isUnavailable(value)).toBe(marker);
          expect(isUnavailable(structuredClone(value))).toBe(marker);
        },
      ),
    );
  });
});

describe('cacheLifeFor', () => {
  beforeEach(() => {
    vi.mocked(cacheLife).mockClear();
  });

  it("names `unavailable` once when any read failed, else the loader's own profile", () => {
    const profile = fc.constantFrom(
      ...(Object.keys(CACHE_LIFE) as ReadonlyArray<CacheLifeProfile>),
    );
    const read = fc.oneof(
      fc.jsonValue({ maxDepth: 2 }),
      fc.constant({ unavailable: true }),
    );
    fc.assert(
      fc.property(profile, fc.array(read, { maxLength: 5 }), (name, reads) => {
        vi.mocked(cacheLife).mockClear();
        cacheLifeFor(name, ...reads);
        const failed = reads.some(isUnavailable);
        expect(vi.mocked(cacheLife).mock.calls).toEqual([
          [failed ? 'unavailable' : name],
        ]);
      }),
    );
  });
});

describe('isStandIn', () => {
  it('is any answer for another day than the one asked', () => {
    const day = fc
      .integer({ max: Date.UTC(2100, 0, 1), min: Date.UTC(2000, 0, 1) })
      .map((ms) => new Date(ms).toISOString().slice(0, 10));
    fc.assert(
      fc.property(day, day, (asked, answered) => {
        expect(isStandIn({ date: answered }, asked)).toBe(asked !== answered);
        expect(isStandIn({ date: asked }, asked)).toBe(false);
      }),
    );
  });
});
