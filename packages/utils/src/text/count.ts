/**
 * Made on first use, not on import: an Intl formatter loads its locale data
 * when built (about 6 ms in a browser, 15-25 ms in a cold Lambda), which every
 * page that bundles this module, and every Lambda that never formats a count,
 * would otherwise pay while its code loads.
 */
let grouped: Intl.NumberFormat | undefined;

/** 10927 → "10,927" */
export const formatGrouped = (value: number): string => {
  grouped ??= new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
  return grouped.format(value);
};

/** "series" (and "crime series") is the same in the plural: never "serieses" */
const regularPlural = (one: string) =>
  one.endsWith('series') ? one : `${one}s`;

/**
 * The noun alone, for a count drawn on its own (a rolling number):
 * `follower`, `followers`, `series`; `many` for irregular plurals.
 */
export const pluralNoun = (
  count: number,
  one: string,
  many = regularPlural(one),
) => (count === 1 ? one : many);

/**
 * `1 episode`, `4,812 episodes` (grouped), `2 series`; `many` for
 * irregular plurals: `plural(n, 'child', 'children')`.
 */
export const plural = (count: number, one: string, many?: string) =>
  `${formatGrouped(count)} ${pluralNoun(count, one, many)}`;
