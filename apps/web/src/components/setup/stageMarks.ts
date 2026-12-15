import type { AppBrand } from '@/components/brand/appNames';

import appletv from './marks/appletv.svg';
import bbc from './marks/bbc.svg';
import disney from './marks/disney.svg';
import netflix from './marks/netflix.svg';
import paramount from './marks/paramount.svg';
import plex from './marks/plex.svg';
import prime from './marks/prime.svg';

/** A static import's URL: Next's image object, or the plain URL a test's bundler gives */
const urlOf = (asset: unknown): string => {
  if (typeof asset === 'string') {
    return asset;
  }
  if (
    typeof asset === 'object' &&
    asset !== null &&
    'src' in asset &&
    typeof asset.src === 'string'
  ) {
    return asset.src;
  }
  throw new Error('A stage mark did not resolve to a URL');
};

/**
 * Finish setting up's stage marks as files, not inline SVG: the stage is
 * hidden on a phone, and a lazy image that isn't displayed is never fetched,
 * so a phone's page carries none of their ~13 kB (twice: HTML and RSC). Each
 * is its brand's own mark in its tile's ink (`stageMarks.test.ts` keeps them
 * the same as `components/brand/logos`).
 */
export const STAGE_MARKS = {
  appletv: urlOf(appletv),
  bbc: urlOf(bbc),
  disney: urlOf(disney),
  netflix: urlOf(netflix),
  paramount: urlOf(paramount),
  plex: urlOf(plex),
  prime: urlOf(prime),
} as const satisfies Partial<Record<AppBrand, string>>;

export type StageApp = keyof typeof STAGE_MARKS;
