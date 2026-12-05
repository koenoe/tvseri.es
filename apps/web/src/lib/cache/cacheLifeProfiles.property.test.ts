import { readFileSync } from 'node:fs';
import path from 'node:path';

import {
  CACHE_LIFE,
  type CacheLifeProfile,
  cacheControlHeader,
} from '@tvseri.es/constants';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { sourceFiles } from '@/test/sourceFiles';

import nextConfig from '../../../next.config';

fc.configureGlobal({ numRuns: 100, seed: 20261130 });

const SRC = path.resolve(import.meta.dirname, '../..');

/** Next drops an entry from the prerender / static shell below 5 minutes */
const PRERENDER_FLOOR_SECONDS = 300;

/** The profiles the web's `use cache` scopes name */
const usedProfiles = [
  ...new Set(
    sourceFiles(SRC).flatMap((file) =>
      [
        ...readFileSync(file, 'utf8').matchAll(
          /\bcacheLife(?:For)?\(\s*'([a-zA-Z]+)'/g,
        ),
      ].map((match) => match[1] as CacheLifeProfile),
    ),
  ),
  // tryApi's failed reads take it through cacheLifeFor at run time
  'unavailable' as const,
];

const lifeOf = (profile: CacheLifeProfile) =>
  (
    nextConfig.cacheLife as Readonly<
      Record<
        string,
        Readonly<{ expire: number; revalidate: number; stale: number }>
      >
    >
  )[profile];

describe('the cacheLife profiles the web uses', () => {
  it('are profiles, and never the API-only stand-in or partial ones', () => {
    expect(usedProfiles.length).toBeGreaterThan(3);
    for (const profile of usedProfiles) {
      expect(Object.keys(CACHE_LIFE)).toContain(profile);
    }
    expect(usedProfiles).not.toContain('standIn');
    expect(usedProfiles).not.toContain('partial');
  });

  it('prerender and regenerate in the background', () => {
    fc.assert(
      fc.property(fc.constantFrom(...usedProfiles), (profile) => {
        const life = lifeOf(profile);
        if (!life) {
          throw new Error(`next.config.ts has no ${profile} profile`);
        }
        const { maxAge, sMaxAge } = CACHE_LIFE[profile];
        expect(life.stale).toBe(maxAge);
        expect(life.revalidate).toBe(sMaxAge);
        expect(life.stale).toBeGreaterThanOrEqual(PRERENDER_FLOOR_SECONDS);
        expect(life.expire).toBeGreaterThanOrEqual(PRERENDER_FLOOR_SECONDS);
        // Past revalidate a visit gets the stale page while it regenerates,
        // never a blocking render
        expect(life.expire).toBeGreaterThan(life.revalidate);
      }),
    );
  });
});

/** A header's `name=seconds` directives */
const secondsIn = (header: string) =>
  Object.fromEntries(
    header
      .split(', ')
      .map((part) => part.split('='))
      .filter((pair) => pair.length === 2)
      .map(([name, value]) => [name, Number(value)]),
  );

describe('one lifetime per profile (cache-1)', () => {
  it('a `use cache` profile keeps what its Cache-Control header says: fresh for s-maxage, then stale-while-revalidate, browsers max-age', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...(Object.keys(CACHE_LIFE) as CacheLifeProfile[])),
        (profile) => {
          const header = secondsIn(
            cacheControlHeader(profile, { scope: 'public' }),
          );
          expect(lifeOf(profile)).toEqual({
            expire:
              (header['s-maxage'] ?? 0) +
              (header['stale-while-revalidate'] ?? 0),
            revalidate: header['s-maxage'],
            stale: header['max-age'],
          });
        },
      ),
    );
  });
});
