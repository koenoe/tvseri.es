import 'server-only';

import type {
  Circle,
  LibraryIds,
  ListItemWithFacts,
  TvSeries,
} from '@tvseri.es/schemas';
import { knownColorOrEmpty } from '@tvseri.es/utils';
import { cardOfSeries } from '@/lib/profile/cardOfSeries';
import type { StartCard } from '@/lib/profile/startCards';
import {
  borrowedDeck,
  finishedPickIds,
  isOwnDeck,
  popularDeck,
  savedSeries,
  savedWithPoster,
  savedWords,
} from '@/lib/profile/startDeck';
import { type OwnerOverview, showOf } from './lane';

/** A Pick one card borrowed from the circle or trending: not on the watchlist */
const borrowedCardOf = (
  card: StartCard,
  backdropColor: string | null | undefined,
): OwnerOverview['pickOne']['cards'][number] => ({
  backdropColor: knownColorOrEmpty(backdropColor),
  metaLine: [card.seasons, card.status].filter(Boolean).join(' · '),
  networkLogo: card.provider?.logo ?? null,
  networkName: card.provider?.name ?? null,
  onWatchlist: false,
  poster: card.poster,
  seriesId: card.id,
  slug: card.slug,
  title: card.title,
});

/**
 * The Pick one deck: the member's own watchlist, else what their circle
 * finished, else trending, without the series Up next already borrowed
 */
export async function pickOneLane({
  borrowedIds,
  circle,
  library,
  trending,
  watchlist,
}: Readonly<{
  borrowedIds: ReadonlyArray<number>;
  circle: Circle | null;
  library: LibraryIds | null;
  trending: ReadonlyArray<TvSeries> | null;
  watchlist: ReadonlyArray<ListItemWithFacts>;
}>): Promise<OwnerOverview['pickOne']> {
  const saved = savedWithPoster(watchlist);
  if (isOwnDeck(saved)) {
    const series = await savedSeries(saved, (id) => showOf(id));
    return {
      badge: null,
      cards: saved.map((item, idx) => {
        const show = series[idx];
        const { seasons, status } = savedWords(item);
        return {
          backdropColor: knownColorOrEmpty(show?.backdropColor),
          metaLine: [seasons, status].filter(Boolean).join(' · '),
          networkLogo: show?.network?.logo ?? null,
          networkName: show?.network?.name ?? null,
          onWatchlist: true,
          poster: item.posterImage,
          seriesId: item.id,
          slug: item.slug,
          title: item.title,
        };
      }),
      source: 'watchlist',
      watchlistCount: saved.length,
    };
  }
  const taken = new Set<number>([...borrowedIds, ...saved.map((i) => i.id)]);
  const circleLoaded = await Promise.all(
    finishedPickIds(circle).map((id) => showOf(id)),
  );
  const circleDeckRaw = circleLoaded
    .filter((s): s is TvSeries => Boolean(s?.posterImage))
    .map((s) => ({ card: cardOfSeries(s), series: s }));
  const borrowedCircle = borrowedDeck(
    circleDeckRaw.map((entry) => entry.card),
    taken,
    library,
  );

  if (borrowedCircle.length > 0) {
    const byId = new Map(circleDeckRaw.map((e) => [e.card.id, e.series]));
    return {
      badge: 'Finished by people you follow',
      cards: borrowedCircle.map((card) =>
        borrowedCardOf(card, byId.get(card.id)?.backdropColor),
      ),
      source: 'circle',
      watchlistCount: saved.length,
    };
  }
  const borrowedTrending = borrowedDeck(
    popularDeck(trending ?? []),
    taken,
    library,
  );
  return {
    badge: borrowedTrending.length > 0 ? 'Popular this week' : null,
    cards: borrowedTrending.map((show) =>
      borrowedCardOf(cardOfSeries(show), show.backdropColor),
    ),
    source: borrowedTrending.length > 0 ? 'trending' : 'empty',
    watchlistCount: saved.length,
  };
}
