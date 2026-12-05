import type { TvSeries } from '@tvseri.es/schemas';

import { getAllListItems, moveListItems } from '@/lib/db/list';
import type { CaughtUpRead } from './rules';

/**
 * Adds a caught-up show to RESUMING_SOON when new episodes air within two
 * weeks (the user's RESUMING_SOON ids are read once, when first needed).
 */
export const createResumingSoon = (userId: string) => {
  let ids: Promise<ReadonlySet<number>> | undefined;
  return async (tvSeries: TvSeries, caughtUp: CaughtUpRead) => {
    const twoWeeksFromNow = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    const isResumingSoon =
      tvSeries.nextEpisodeToAir &&
      new Date(tvSeries.nextEpisodeToAir.airDate) <= twoWeeksFromNow;
    if (!isResumingSoon) {
      return;
    }

    ids ??= getAllListItems({ listId: 'RESUMING_SOON', userId }).then(
      (items) => new Set(items.map((item) => item.id)),
    );
    if ((await ids).has(tvSeries.id)) {
      return;
    }

    // RESUMING_SOON is a subset of the caught-up lists: only while the show
    // is still in the one it was read in (an unmark meanwhile took it out)
    const added = await moveListItems({
      id: tvSeries.id,
      keep: [caughtUp],
      put: {
        createdAt: Date.now(),
        id: tvSeries.id,
        listId: 'RESUMING_SOON',
        posterPath: tvSeries.posterPath,
        read: null,
        slug: tvSeries.slug,
        status: tvSeries.status,
        title: tvSeries.title,
      },
      remove: [],
      userId,
    });
    if (added) {
      console.log(
        `[UPDATE] | ${userId} | ${tvSeries.title} | Added to RESUMING_SOON (new episodes within 2 weeks)`,
      );
    }
  };
};
