/**
 * The product's one rating format: a 0–10 score to one decimal ("8.6"),
 * drawn after the star (the show page's IMDb badge, the episode modal),
 * never a percentage. Empty for an unrated show (a 0 or none).
 */
export const formatScore = (score: number | null | undefined): string =>
  typeof score === 'number' && score > 0 ? score.toFixed(1) : '';

/** The same score in running text, with its star: "★ 8.6" ('' when unrated). */
export const ratingText = (score: number | null | undefined): string => {
  const value = formatScore(score);
  return value ? `★ ${value}` : '';
};

const votesFormat = new Intl.NumberFormat('en', {
  maximumFractionDigits: 1,
  notation: 'compact',
});

/** A vote count as the IMDb badge writes it: "350K", "1.2M" */
export const formatVotes = (votes: number): string => votesFormat.format(votes);

/** An age rating ("15", "TV-MA") in words: "Rated 15" */
export const ratedLabel = (rating: string): string => `Rated ${rating}`;
