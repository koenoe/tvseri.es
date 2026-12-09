import 'server-only';

import {
  type AppLanding,
  type AppLandingKind,
  AppLandingKindSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { CACHE_HEADERS } from '@/app/api/cacheHeaders';
import { END_LINE } from '@/lib/discover/endLines';

import { AppNotFound, degradedIf } from '../appRoute';
import { genreLanding } from './landing/genre';
import { networkLanding } from './landing/network';
import { themeLanding } from './landing/theme';
import type { LandingParts } from './landing/types';

const BUILDERS: Readonly<
  Partial<Record<AppLandingKind, (slug: string) => Promise<LandingParts>>>
> = {
  genre: genreLanding,
  network: networkLanding,
  theme: themeLanding,
};

/**
 * A Discover landing as its web page draws it: the hero, the sections in
 * the page's order (one it steps aside left out), the end card. 404 for a
 * kind that has none, or where the page calls `notFound()`.
 */
export async function landingAnswer(
  kind: string,
  slug: string,
): Promise<AppLanding> {
  const parsed = v.safeParse(AppLandingKindSchema, kind);
  const build = parsed.success ? BUILDERS[parsed.output] : undefined;
  if (!parsed.success || !build) {
    throw new AppNotFound();
  }
  const parts = await build(slug);
  const sections = parts.sections.filter((section) => section !== null);
  return degradedIf(
    {
      end: { line: END_LINE[parsed.output], title: parts.end },
      ground: parts.ground,
      hero: parts.hero,
      kind: parsed.output,
      sections,
      slug,
    },
    parts.degraded || sections.some((section) => section.failed),
  );
}

/**
 * The CDN's life for a landing: the shortest of its reads. A genre's
 * Trending and a network's tile are `short` (their lists and dates move
 * daily); every other kind reads `medium` lists, facts and picks.
 */
const LIFE: Readonly<Record<AppLandingKind, 'medium' | 'short'>> = {
  country: 'medium',
  decade: 'medium',
  duration: 'medium',
  genre: 'short',
  language: 'medium',
  network: 'short',
  theme: 'medium',
};

export const landingLife = (landing: AppLanding): string =>
  CACHE_HEADERS[LIFE[landing.kind]];
