import 'server-only';

import type { ListItemWithFacts } from '@tvseri.es/schemas';

import { apiFetch } from '@/lib/api/client';
import { cardOfSeries } from '@/lib/profile/cardOfSeries';
import type { StartCard } from '@/lib/profile/startCards';
import {
  borrowedDeck,
  finishedPickIds,
  isOwnDeck,
  SAVED_LIMIT,
  savedSeries,
  savedWithPoster,
  savedWords,
} from '@/lib/profile/startDeck';
import { loadSeriesOrNull } from '@/lib/series/loaders';
import { loadCircle } from '../../../_data/circle';
import { loadViewerLibrary } from '../../../_data/library';
import { type Profile, withToken } from '../../../_data/profile';
import { orNull } from '../../../_lib/orNull';
import { borrowedUpNextIds } from '../../overview/up-next/loadUpNext';
import { loadTrendingCards } from './trending';

/** Where the deck's cards come from: the owner's own list first */
export type StartSource = 'watchlist' | 'circle' | 'trending';

export type StartDeck = Readonly<{
  cards: ReadonlyArray<StartCard>;
  source: StartSource;
}>;

/** The owner's saved shows that have a poster, newest first */
async function watchlistItems(
  profile: Profile,
): Promise<ReadonlyArray<ListItemWithFacts>> {
  const page = await apiFetch<
    Readonly<{ items: ReadonlyArray<ListItemWithFacts> }>
  >('/user/:id/list/:list', {
    ...withToken(profile),
    params: { id: profile.user.id, list: 'watchlist' },
    query: { include: 'facts', limit: SAVED_LIMIT },
  });
  return savedWithPoster(page.items);
}

async function watchlistCards(
  items: ReadonlyArray<ListItemWithFacts>,
): Promise<ReadonlyArray<StartCard>> {
  const series = await savedSeries(items, loadSeriesOrNull);
  return items.map((item, index) => {
    const network = series[index]?.network;
    return {
      ...savedWords(item),
      id: item.id,
      poster: item.posterImage,
      provider: network?.logo
        ? { logo: network.logo, name: network.name }
        : null,
      slug: item.slug,
      title: item.title,
    };
  });
}

/** Series the people you follow finished */
async function circleCards(
  profile: Profile,
): Promise<ReadonlyArray<StartCard>> {
  const finished = finishedPickIds(await orNull(loadCircle(profile)));
  const series = await Promise.all(finished.map((id) => loadSeriesOrNull(id)));
  return series.flatMap((show) =>
    show?.posterImage ? [cardOfSeries(show)] : [],
  );
}

/**
 * The deck: the owner's watchlist once it holds three shows, else shows the
 * people they follow finished, else Popular this week. A borrowed deck
 * (circle, trending) never repeats a show Up next borrowed nor one already
 * in the library (watching, finished, saved: it is something new).
 */
export async function loadStartDeck(profile: Profile): Promise<StartDeck> {
  const watchlist = await watchlistItems(profile);
  if (isOwnDeck(watchlist)) {
    return { cards: await watchlistCards(watchlist), source: 'watchlist' };
  }
  // A borrowed deck only leaves the saved shows out: no logo reads for them
  const [circle, upNext, library] = await Promise.all([
    circleCards(profile),
    borrowedUpNextIds(profile),
    loadViewerLibrary(profile),
  ]);
  const taken = new Set([...upNext, ...watchlist.map((item) => item.id)]);
  const borrowed = (cards: ReadonlyArray<StartCard>) =>
    borrowedDeck(cards, taken, library);
  if (circle.length > 0) {
    return { cards: borrowed(circle), source: 'circle' };
  }
  return { cards: borrowed(await loadTrendingCards()), source: 'trending' };
}
