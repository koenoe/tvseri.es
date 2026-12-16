import { RatedBadge, UnratedBadge } from '@/components/ui/rating/ImdbBadge';
import { isUnavailable } from '@/lib/cache/unavailable';
import { loadRating } from '@/lib/series/pageLoaders';

/**
 * Links to IMDb when the show has an IMDb id; no vote line without votes (never
 * "0"). Without a rating (IMDb has none, or the ratings read failed) a show
 * with an IMDb id gets the same badge greyed out, in the same box and still a
 * link to the title on IMDb; one without an IMDb id gets nothing.
 */
export default async function ImdbRating({
  imdbId,
  seriesId,
}: Readonly<{ imdbId: string | null; seriesId: number }>) {
  const rating = await loadRating(seriesId);
  if (isUnavailable(rating) || !rating) {
    // Nothing at all without a link, so the actions' cell collapses
    // (`HERO_RATING_CELL`) and the buttons sit flush left
    return imdbId ? <UnratedBadge imdbId={imdbId} /> : null;
  }
  return (
    <RatedBadge imdbId={imdbId} value={rating.value} votes={rating.votes} />
  );
}
