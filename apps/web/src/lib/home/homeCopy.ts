import { monthName } from '@/lib/format/months';

import type { HomeSectionKind } from './order';

/**
 * Home's words, in one pure module: each section, its placeholder and its
 * error card draw the same title, and a client other than the web page can
 * name a section by its kind (`order.ts`).
 */

/** Each kind's title; a kind titled from its data builds on its own */
export const HOME_TITLE: Readonly<Record<HomeSectionKind, string>> = {
  'because-you-watched': 'Because you watched',
  'binge-wall': 'What to binge',
  'continue-watching': 'Continue watching',
  countdown: 'Next big premiere',
  /** the label's words before the show's title (the placeholder draws them too) */
  'more-genre': 'More for you',
  'new-this-week': 'New this week',
  'pick-one': 'Can’t decide? Let us pick',
  premieres: 'Premieres',
  spotlight: 'Trending this week',
  stills: 'One season in stills',
  'this-week': 'This week for you',
  'top-picks': 'Top Picks',
  'whats-on': 'What’s on',
};

export const HOME_SUBTITLE = {
  premieres: 'New series and new seasons, next 60 days',
  'this-week': 'From the series you follow',
} as const satisfies Partial<Record<HomeSectionKind, string>>;

/** "Top Picks for November" */
export const topPicksTitle = (day: string) =>
  `${HOME_TITLE['top-picks']} for ${monthName(day)}`;

/** "Because you watched Severance" */
export const becauseYouWatchedTitle = (show: string) =>
  `${HOME_TITLE['because-you-watched']} ${show}`;

/** "More Drama" */
export const moreGenreTitle = (genre: string) => `More ${genre}`;

/** A card's button to its series: "Open The Wire" */
export const openLabel = (title: string) => `Open ${title}`;
