import 'server-only';

import type {
  Circle,
  Overview,
  TvSeries,
  UpNextItem,
} from '@tvseri.es/schemas';
import { knownColorOrEmpty } from '@tvseri.es/utils';

import { loadUpNextArt } from '@/components/up-next/loadUpNextArt';
import { logoRatioOf } from '@/lib/home/slide';
import {
  circleCandidates,
  type PickCandidate,
  pickWords,
  popularCandidates,
} from '@/lib/profile/borrowedPicks';
import { loadSeasonForWrite } from '@/lib/series/forWrite';

import { continueItemOf } from '../../home/itemMappers';
import { optionalProfileRead } from '../profileUser';
import { type OwnerLane, showOf } from './lane';

type UpNextLane = OwnerLane<'upNext'>;

/** The picks that fill an empty Up next, never a failed one: the circle's, else trending's */
export function borrowedFor(
  overview: Overview | null,
  circle: Circle | null,
  trending: ReadonlyArray<TvSeries> | null,
): ReadonlyArray<PickCandidate> {
  if (overview?.upNext.length !== 0) {
    return [];
  }
  const fromCircle = circleCandidates(circle);
  return fromCircle.length > 0 ? fromCircle : popularCandidates(trending ?? []);
}

/** The first two cards have wide art, the first its colour too */
async function itemsOf(
  upNext: ReadonlyArray<UpNextItem>,
  now: number,
): Promise<UpNextLane['items']> {
  const [first, second] = upNext;
  if (!first) {
    return [];
  }
  const [firstArt, secondArt, firstSeries] = await Promise.all([
    optionalProfileRead(loadUpNextArt(first.seriesId)),
    optionalProfileRead(loadUpNextArt(second?.seriesId)),
    showOf(first.seriesId),
  ]);
  return upNext.map((item, idx) =>
    continueItemOf(
      item,
      now,
      idx === 0 ? firstArt : idx === 1 ? secondArt : null,
      idx === 0 ? knownColorOrEmpty(firstSeries?.backdropColor) : '',
    ),
  );
}

async function pickOf(
  candidate: PickCandidate,
): Promise<UpNextLane['borrowedPicks'][number] | null> {
  const [loaded, season] = await Promise.all([
    showOf(candidate.id),
    optionalProfileRead(loadSeasonForWrite(candidate.id, 1)),
  ]);
  const series = loaded ?? candidate.listed;
  if (!series) {
    return null;
  }
  const words = pickWords(candidate, series, season);
  return {
    backdrop: series.backdropImage ?? '',
    backdropColor: knownColorOrEmpty(series.backdropColor),
    code: words.code,
    episodeCount: series.numberOfEpisodes,
    episodeTitle: words.episodeTitle,
    facts: words.facts.map((fact) => fact.text),
    logo: series.titleTreatmentImage ?? '',
    logoRatio: logoRatioOf(series),
    poster: series.posterImage ?? '',
    seriesId: series.id,
    slug: series.slug,
    sourceLabel: candidate.line,
    title: series.title,
  };
}

/** Up next, and the picks `borrowed` to fill an empty one */
export async function upNextLane(
  { upNext }: Overview,
  borrowed: ReadonlyArray<PickCandidate>,
  now: number,
): Promise<UpNextLane> {
  const [items, picks] = await Promise.all([
    itemsOf(upNext, now),
    Promise.all(borrowed.map(pickOf)),
  ]);
  return { borrowedPicks: picks.filter((pick) => pick !== null), items };
}
