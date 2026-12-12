import 'server-only';

import { GetStartedStatusSchema, type WatchProvider } from '@tvseri.es/schemas';

import { apiFetch } from '@/lib/api/client';
import { type SeenShow, unseenShows } from '@/lib/profile/unseenShows';
import { streamingServices } from '@/lib/watchProviders/streamingServices';

import { loadViewerLibrary } from '../../../_data/library';
import { type Profile, withToken } from '../../../_data/profile';
import { loadTopRated } from '../../../_data/trending';
import { orNull } from '../../../_lib/orNull';
import { loadStartDeck } from '../../sidebar/start/loadStart';
import { borrowedUpNextIds } from '../up-next/loadUpNext';

const PROVIDERS = 6;
const DEFAULT_REGION = 'GB';

export { type SeenShow, unseenShows };

/**
 * Null when the read fails or its answer is not a status: the block then
 * hides. Deliberately not shared with Home's `getGetStarted`: a failure
 * there fails the whole slot, here it hides only this block.
 */
export const loadGetStartedStatus = (profile: Profile) =>
  orNull(
    apiFetch('/me/get-started', {
      ...withToken(profile),
      schema: GetStartedStatusSchema,
    }),
  );

/**
 * The services you can pick in your region, and the shows to mark as seen:
 * All-time favourites, minus every show already in one of your lists (a show
 * you have any history of is never offered, so "seen" can't touch it), and
 * minus the shows Up next and Pick one borrowed: a show appears
 * in one day-one block only, and this grid comes last.
 */
export async function loadGetStartedChoices(
  profile: Profile,
  country: string | null | undefined,
): Promise<
  Readonly<{
    providers: ReadonlyArray<WatchProvider>;
    shows: ReadonlyArray<SeenShow>;
  }>
> {
  const region = country || DEFAULT_REGION;
  // The region's services are read uncached and without colours here, on
  // purpose: Settings' `loadRegionProviders` is cached and carries colours.
  const [providers, shows, library, taken] = await Promise.all([
    orNull(
      apiFetch<ReadonlyArray<WatchProvider>>('/discover/watch-providers', {
        query: { region },
      }),
    ),
    loadTopRated(),
    loadViewerLibrary(profile),
    borrowedShowIds(profile),
  ]);
  return {
    providers: streamingServices(providers ?? []).slice(0, PROVIDERS),
    shows: unseenShows(shows ?? [], library, taken),
  };
}

/** The shows Up next and a borrowed Pick one deck show */
async function borrowedShowIds(profile: Profile): Promise<ReadonlySet<number>> {
  const [upNext, deck] = await Promise.all([
    borrowedUpNextIds(profile),
    loadStartDeck(profile),
  ]);
  const deckIds =
    deck.source === 'watchlist' ? [] : deck.cards.map((card) => card.id);
  return new Set([...upNext, ...deckIds]);
}
