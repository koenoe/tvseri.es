import { starGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import { isUnavailable } from '@/lib/cache/unavailable';
import { formatScore } from '@/lib/format/rating';

import { loadRating } from '../../_data/loaders';

const votesFormat = new Intl.NumberFormat('en', {
  maximumFractionDigits: 1,
  notation: 'compact',
});

/** "330K": the vote count, abbreviated. */
const formatVotes = (votes: number) => votesFormat.format(votes);

const IMDB_URL = 'https://www.imdb.com/title/';

/**
 * The value and the votes sit close: line boxes as tall as the type (22px
 * under a 24px value, so its baseline is the box's bottom; 20px on phones).
 * A 2px margin puts the vote count about 6px under the value's digits at
 * every width: it reads with the rating, not as a line of its own.
 */
const VALUE =
  'block font-semibold text-[20px] leading-5 tabular-nums md:text-[24px] md:leading-[22px]';
const VOTES = 'mt-0.5 block text-caption/none text-white/60 tabular-nums';
/**
 * The value's line, at least as wide as the placeholder's bar, so the
 * buttons beside the badge sit where they will (a rated or unrated badge)
 */
const VALUE_LINE = 'flex min-w-[60px] items-baseline gap-1 md:min-w-[65px]';
const BADGE = 'inline-flex items-center gap-2.5';
const STAR = 'size-[22px] shrink-0 md:size-6';
const OUT_OF = 'text-body-sm/none text-white/60';
const RATED_STAR = `${STAR} text-[#fde047]`;
// contrast-exempt: the greyed-out star, decorative
const UNRATED_STAR = `${STAR} text-white/40`;
const RATED_BADGE = `${BADGE} text-white`;
const UNRATED_BADGE = `${BADGE} text-white/60 transition-colors hover:text-white/80`;
const STAR_GHOST = `size-[22px] rounded-full md:size-6 ${GHOST_FILL}`;
const VALUE_GHOST = `h-5 w-[60px] rounded-4 md:h-[22px] md:w-[65px] ${GHOST_FILL}`;
const VOTES_GHOST = `h-2 w-9 rounded-4 ${GHOST_FILL}`;

const imdbHref = (imdbId: string) => `${IMDB_URL}${imdbId}/`;

/**
 * The show's IMDb rating: a filled star, "8.5 / 10" and the votes under it
 * (22px star and 20px value on phones). Links to IMDb
 * when the show has an IMDb id; no vote line without votes (never "0").
 * Without a rating (IMDb has none, or the ratings read failed) a show with
 * an IMDb id gets the same badge greyed out, "– / 10" over "No rating", in
 * the same box and still a link to the title on IMDb; one without an IMDb
 * id gets nothing.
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

/** A rating to show: the yellow star, "8.5 / 10" and the votes */
export function RatedBadge({
  imdbId,
  value: rated,
  votes: count,
}: Readonly<{ imdbId: string | null; value: number; votes: number }>) {
  const value = formatScore(rated);
  const votes = formatVotes(count);
  const body = (
    <>
      <Icon active className={RATED_STAR} glyph={starGlyph} size={24} />
      <span>
        <span className={VALUE_LINE}>
          <b className={VALUE}>{value}</b>
          <span className={OUT_OF}>/ 10</span>
        </span>
        {count > 0 ? <small className={VOTES}>{votes}</small> : null}
      </span>
    </>
  );
  const label =
    count > 0
      ? `IMDb rating ${value} out of 10, ${votes} votes`
      : `IMDb rating ${value} out of 10`;
  const href = imdbId ? imdbHref(imdbId) : null;
  return href ? (
    <a
      aria-label={label}
      className={RATED_BADGE}
      data-slot="imdb"
      href={href}
      rel="noopener noreferrer"
      target="_blank"
    >
      {body}
    </a>
  ) : (
    <span aria-label={label} className={BADGE} data-slot="imdb" role="img">
      {body}
    </span>
  );
}

/** No rating to show: the badge greyed out, a way to look it up on IMDb */
export function UnratedBadge({ imdbId }: Readonly<{ imdbId: string }>) {
  const href = imdbHref(imdbId);
  return (
    <a
      aria-label="Rating unavailable. Open on IMDb"
      className={UNRATED_BADGE}
      data-slot="imdb"
      data-unrated=""
      href={href}
      rel="noopener noreferrer"
      target="_blank"
    >
      <Icon className={UNRATED_STAR} glyph={starGlyph} size={24} />
      <span>
        <span className={VALUE_LINE}>
          <b className={VALUE}>–</b>
          <span className={OUT_OF}>/ 10</span>
        </span>
        <small className={VOTES}>No rating</small>
      </span>
    </a>
  );
}

/**
 * The rating's space while it loads: flat ghosts for the star, the value and
 * the votes (the votes' 12px line, 8px bar, as far under the value as the
 * loaded one), one pulsing layer.
 */
export function ImdbRatingSkeleton() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex animate-ghost items-center gap-2.5"
      data-placeholder="imdb"
    >
      <span className={STAR_GHOST} />
      <span className="flex flex-col gap-2">
        <span className={VALUE_GHOST} />
        <span className={VOTES_GHOST} />
      </span>
    </span>
  );
}
