import 'server-only';

import type { UpNextFact } from '@/components/up-next/upNextCopy';
import {
  circleCandidates,
  type PickCandidate,
  pickWords,
  popularCandidates,
} from '@/lib/profile/borrowedPicks';
import { loadSeasonForWrite } from '@/lib/series/forWrite';
import { loadSeriesOrNull } from '@/lib/series/loaders';
import { loadTrendingOrNull } from '@/lib/series/trending';
import { loadCircle } from '../../../_data/circle';
import { loadOverview } from '../../../_data/overview';
import type { Profile } from '../../../_data/profile';
import { orNull } from '../../../_lib/orNull';

/** A borrowed show for an empty Up next (from your circle, else Popular this week) */
export type HeroPick = Readonly<{
  seriesId: number;
  slug: string;
  title: string;
  backdrop?: string;
  logo?: string;
  facts: ReadonlyArray<UpNextFact>;
  code: string;
  episodeTitle: string;
  /** "Not started · 26 episodes" */
  episodes: number;
}>;

/** `null`: the pick's source is down (draw the failed hero, never the small empty card) */
type Candidates = ReadonlyArray<PickCandidate> | null;

async function loadCandidates(profile: Profile): Promise<Candidates> {
  const fromCircle = circleCandidates(await orNull(loadCircle(profile)));
  if (fromCircle.length > 0) {
    return fromCircle;
  }
  const trending = await loadTrendingOrNull();
  return trending && popularCandidates(trending);
}

async function toPick(candidate: PickCandidate): Promise<HeroPick | null> {
  const [loaded, season] = await Promise.all([
    loadSeriesOrNull(candidate.id),
    loadSeasonForWrite(candidate.id, 1),
  ]);
  const series = loaded ?? candidate.listed;
  if (!series) {
    return null;
  }
  return {
    ...pickWords(candidate, series, season),
    backdrop: series.backdropImage,
    episodes: series.numberOfEpisodes,
    logo: series.titleTreatmentImage,
    seriesId: series.id,
    slug: series.slug,
    title: series.title,
  };
}

/**
 * Up to three borrowed shows for an empty Up next; `null` when the source
 * (Popular this week) is unavailable.
 */
export async function loadPicks(
  profile: Profile,
): Promise<ReadonlyArray<HeroPick> | null> {
  const candidates = await loadCandidates(profile);
  if (!candidates) {
    return null;
  }
  const picks = await Promise.all(candidates.map(toPick));
  return picks.filter((pick): pick is HeroPick => pick !== null);
}

/**
 * The shows an empty Up next borrows (its pick and the two × Not now swaps
 * to), first in the order of the day-one blocks: Pick one leaves these out.
 * Empty once something is in progress. Every read is the one Up next makes (memoised per render).
 */
export async function borrowedUpNextIds(
  profile: Profile,
): Promise<ReadonlySet<number>> {
  const overview = await loadOverview(profile);
  if (overview.upNext.length > 0) {
    return new Set();
  }
  const candidates = await loadCandidates(profile);
  return new Set((candidates ?? []).map((candidate) => candidate.id));
}
