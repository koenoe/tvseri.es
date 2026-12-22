import 'server-only';

import type { AppProfileOverview, LibraryIds } from '@tvseri.es/schemas';
import { knownColorOrEmpty } from '@tvseri.es/utils';
import type { ViewerContext } from '@/auth/viewerContext';
import { apiFetch } from '@/lib/api/client';
import { logoRatioOf } from '@/lib/home/slide';
import { favouriteFacts, suggestionFacts } from '@/lib/profile/favouriteFacts';
import { RELATION_LABEL, relationOf } from '@/lib/profile/relation';
import { optionalProfileRead } from '../profileUser';
import { type ListPage, shelfTotal, showOf } from './lane';

/** Favourites, and what an owner with none is offered: series they finished */
export async function favouritesLane({
  isOwner,
  now,
  page,
  total,
  userId,
  viewer,
  viewerLibrary,
}: Readonly<{
  isOwner: boolean;
  now: number;
  /** Null when the list didn't load */
  page: ListPage | null;
  total: number | null;
  userId: string;
  viewer: ViewerContext;
  viewerLibrary: LibraryIds | null;
}>): Promise<AppProfileOverview['favourites']> {
  // a list that didn't load is its failed block, never "no favourites"
  if (!page) {
    return null;
  }
  const favItems = page.items.slice(0, 5);
  const favSeriesList = await Promise.all(
    favItems.map((item) => showOf(item.id)),
  );
  const finishedSuggestionsRaw =
    isOwner && favItems.length === 0
      ? await optionalProfileRead(
          apiFetch<ListPage>('/user/:id/list/:list', {
            accessToken: viewer.accessToken,
            params: { id: userId, list: 'watched' },
            query: { include: 'facts', limit: 4 },
          }),
        )
      : null;
  const suggItems = finishedSuggestionsRaw?.items.slice(0, 4) ?? [];
  const suggSeriesList = await Promise.all(
    suggItems.map((item) => showOf(item.id)),
  );

  return {
    items: favItems.map((item, idx) => {
      const series = favSeriesList[idx];
      const facts = item.facts
        ? favouriteFacts(item.facts, { history: isOwner, now }).map(
            (f) => f.text,
          )
        : [];
      const rel =
        !isOwner && viewerLibrary
          ? relationOf(viewerLibrary, item.id, { ownerFavourite: true })
          : null;
      return {
        backdrop: item.facts?.backdropImage || series?.backdropImage || '',
        backdropColor: knownColorOrEmpty(series?.backdropColor),
        facts,
        inFavourites: true,
        logo: series?.titleTreatmentImage ?? '',
        logoRatio: series ? logoRatioOf(series) : null,
        relation: rel ? { kind: rel, label: RELATION_LABEL[rel] } : null,
        seriesId: item.id,
        slug: item.slug,
        title: item.title,
      };
    }),
    suggestions: suggItems.map((item, idx) => {
      const series = suggSeriesList[idx];
      return {
        backdrop: item.facts?.backdropImage || series?.backdropImage || '',
        backdropColor: knownColorOrEmpty(series?.backdropColor),
        facts: item.facts
          ? suggestionFacts(item.facts, now).map((f) => f.text)
          : [],
        inFavourites: false,
        logo: series?.titleTreatmentImage ?? '',
        logoRatio: series ? logoRatioOf(series) : null,
        relation: null,
        seriesId: item.id,
        slug: item.slug,
        title: item.title,
      };
    }),
    totalCount: shelfTotal(total, favItems.length),
  };
}
