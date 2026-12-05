type Ranked = Readonly<{
  rank: number;
  series: Readonly<{ backdropImage?: string | null }>;
}>;

/**
 * Home's "New this week": rank order, led by the highest-ranked item with a
 * backdrop (the lead is drawn wide on it); with none, no lead. The API orders
 * its answer this way, and the web again after leaving out the shows its
 * neighbours already draw.
 */
export const leadFirst = <T extends Ranked>(
  items: ReadonlyArray<T>,
): ReadonlyArray<T> => {
  const ranked = [...items].sort((a, b) => a.rank - b.rank);
  const lead = ranked.findIndex((item) => !!item.series.backdropImage);
  if (lead <= 0) {
    return ranked;
  }
  return [ranked[lead]!, ...ranked.slice(0, lead), ...ranked.slice(lead + 1)];
};
