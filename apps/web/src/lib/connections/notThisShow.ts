/** The Not this show list's own words, beside its lines */
export const NOT_THIS_SHOW_WORDS = {
  forget: 'Forget',
  title: 'Wrong series',
} as const;

export const notThisShowLine = (serviceTitle: string, show: string): string =>
  `“${serviceTitle}” isn’t ${show}`;

export const notThisShowLede = (service: string): string =>
  `${service} titles that later syncs won’t match to these series.`;

/** Forget's label for assistive tech: the line it forgets */
export const forgetLabel = (line: string): string => `Forget ${line}`;
