'use client';

import type { AiringBinge } from '@tvseri.es/schemas';
import useCachedJson, { cachedJson } from './useCachedJson';

/** The public binge-day route (`/api/series/:id/binge`), CDN-cached */
export const bingeUrl = (seriesId: number) => `/api/series/${seriesId}/binge`;

/**
 * A show's airing season to wait out and its binge day, read once per tab
 * when `load` (a Remote opened; a page that has it passes it instead):
 * undefined while loading, null when there is none or the read failed
 */
export const useAiringBinge = (
  seriesId: number,
  load: boolean,
): AiringBinge | null | undefined =>
  useCachedJson<AiringBinge | null>(load ? bingeUrl(seriesId) : null);

/** A show's binge day as this tab has read it (B on its tile), else undefined */
export const knownBinge = (seriesId: number): AiringBinge | null | undefined =>
  cachedJson<AiringBinge | null>(bingeUrl(seriesId));
