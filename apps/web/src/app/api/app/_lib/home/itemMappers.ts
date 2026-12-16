import 'server-only';

import type { AppHomeMe, ComingUpItem, UpNextItem } from '@tvseri.es/schemas';

import { ticketText } from '@/components/ticket/ticketText';
import type { UpNextArt } from '@/components/up-next/UpNextItemCard';
import {
  airedPercent,
  FACT_LOOK,
  lastWatchedLabel,
  ownerFacts,
  recentSyncService,
} from '@/components/up-next/upNextCopy';
import { ticketDate } from '@/lib/home/premiereFormat';
import { bingeRowFact } from '@/lib/profile/upNextWait';

import { factsOf } from './homeTile';

type ContinueItemAnswer = NonNullable<
  AppHomeMe['continueWatching']
>['items'][number];
type ThisWeekItemAnswer = AppHomeMe['thisWeek'][number];

/** The card's facts line as the web's card words it, each with how it's drawn */
export const upNextFactsOf = (
  item: UpNextItem,
  now: number,
): ContinueItemAnswer['facts'] =>
  ownerFacts(item, now).map((fact) => ({
    highlight: fact.highlight ?? false,
    icon: FACT_LOOK[fact.kind].icon,
    kind: fact.kind,
    text: fact.text,
    wideOnly: FACT_LOOK[fact.kind].wideOnly,
  }));

/**
 * When the row's synced watch came in, while the row names its service: the
 * app words the day itself, as the answer may be painted again tomorrow
 */
const recentSyncAtOf = (item: UpNextItem, now: number): number | null =>
  recentSyncService(item, now) === null ? null : item.lastWatchedAt;

export function continueItemOf(
  item: UpNextItem,
  now: number,
  art: UpNextArt | null,
  backdropColor = '',
): ContinueItemAnswer {
  const done = item.seasonDone ?? item.seasonWatched;
  return {
    airDate: item.airDate ?? '',
    airedCount: done,
    airedPercent: airedPercent(item),
    allOutOn: item.allOutOn ?? null,
    backdrop: art?.backdropImage ?? '',
    backdropColor,
    code: item.code,
    dripFact: bingeRowFact(item),
    episode: item.episode,
    episodeTitle: item.episodeTitle ?? '',
    facts: upNextFactsOf(item, now),
    hasMoreAiredSeasons:
      (item.allOutSeasons ?? []).some((s) => s > item.season) ||
      (item.nextToAir !== null && item.nextToAir.season > item.season),
    isLatest: item.isLatest,
    lastWatchedAt: item.lastWatchedAt,
    lastWatchedCode: item.lastWatchedCode,
    lastWatchedLabel: lastWatchedLabel(item, now),
    logo: art?.titleTreatmentImage ?? '',
    logoRatio: null,
    nextAirDate: item.nextToAir?.airDate ?? '',
    nextSeasonTba: item.nextSeasonTba,
    nextToAir: item.nextToAir
      ? {
          airDate: item.nextToAir.airDate,
          episode: item.nextToAir.episode,
          season: item.nextToAir.season,
        }
      : null,
    poster: item.posterImage,
    recentSyncAt: recentSyncAtOf(item, now),
    recentSyncService: recentSyncService(item, now),
    runtime: item.runtime ?? 0,
    season: item.season,
    seasonDone: done,
    seasonFinale: item.seasonFinale,
    seriesId: item.seriesId,
    slug: item.slug,
    still: '',
    timeLeftMinutes: item.timeLeftMinutes,
    title: item.title,
    totalCount: item.seasonTotal,
    toWatch: item.toWatch,
    watchedCount: item.seasonWatched,
  };
}

export function thisWeekItemOf(item: ComingUpItem): ThisWeekItemAnswer {
  const text = ticketText(item);
  const metaParts: Array<readonly ['date' | 'seasons' | 'genres', string]> = [
    ['date', ticketDate(item.date)],
  ];
  if (text.note) {
    metaParts.push(['seasons', text.note]);
  }
  return {
    airDate: item.date,
    backdrop: '',
    code: text.badge,
    color: '',
    episode: item.episode,
    ...factsOf(...metaParts),
    isFinale: text.kind === 'finale',
    kind: text.kind,
    label: text.label ?? '',
    logo: '',
    logoRatio: null,
    note: text.note,
    onWatchlist: item.onWatchlist,
    poster: item.posterImage,
    provider: item.provider
      ? { logo: item.provider.logoImage, name: item.provider.name }
      : null,
    season: item.season,
    seriesId: item.seriesId,
    title: item.title,
    waiting: item.waiting !== undefined,
  };
}
