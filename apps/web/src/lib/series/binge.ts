import type { AiringBinge, WaitSeason } from '@tvseri.es/schemas';
import { waitingSeason } from '@tvseri.es/utils';

/**
 * The wait as a page shows it (`waitingSeason`): a binge exists only while
 * its season isn't all out and the show isn't over (the API's
 * `GET /series/:id/binge`), so the wait holds for that season and no other
 */
export const waitingIn = (
  binge: AiringBinge | null | undefined,
  wait: WaitSeason | null | undefined,
): WaitSeason | null =>
  waitingSeason(wait, {
    isAllOut: (season) => season !== binge?.season,
    over: false,
  });
