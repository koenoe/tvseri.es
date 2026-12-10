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
import { countryLanding } from './landing/country';
import { decadeLanding } from './landing/decade';
import { durationLanding } from './landing/duration';
import { genreLanding } from './landing/genre';
import { languageLanding } from './landing/language';
import { networkLanding } from './landing/network';
import { themeLanding } from './landing/theme';
import type { LandingParts } from './landing/types';

const BUILDERS: Readonly<
  Record<AppLandingKind, (slug: string) => Promise<LandingParts>>
> = {
  country: countryLanding,
  decade: decadeLanding,
  duration: durationLanding,
  genre: genreLanding,
  language: languageLanding,
  network: networkLanding,
  theme: themeLanding,
};

/**
 * A Discover landing as its web page draws it: the hero, the sections in
 * the page's order (one it steps aside left out), the end card. 404 for a
 * kind that isn't one, or where the page calls `notFound()`.
 */
export async function landingAnswer(
  kind: string,
  slug: string,
): Promise<AppLanding> {
  const parsed = v.safeParse(AppLandingKindSchema, kind);
  if (!parsed.success) {
    throw new AppNotFound();
  }
  const parts = await BUILDERS[parsed.output](slug);
  const sections = parts.sections.filter((section) => section !== null);
  return degradedIf(
    {
      dotMap: parts.dotMap ?? null,
      end: { line: END_LINE[parsed.output], title: parts.end },
      glow: parts.glow ?? null,
      ground: parts.ground,
      hero: parts.hero,
      kind: parsed.output,
      sections,
      slug,
      wash: parts.wash ?? null,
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
