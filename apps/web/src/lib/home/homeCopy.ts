import type { Feature } from '@tvseri.es/schemas';
import type { ToyKind } from '@tvseri.es/utils';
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
  feature: 'Today’s feature',
  'hidden-gems': 'Hidden gems',
  /** the label's words before the show's title (the placeholder draws them too) */
  'if-you-liked': 'If you liked',
  'more-genre': 'More for you',
  'new-this-week': 'New this week',
  'pick-one': 'Can’t decide? Let us pick',
  premieres: 'Premieres',
  spotlight: 'Trending this week',
  'this-week': 'This week for you',
  'top-picks': 'Top Picks',
  toy: 'Today’s toy',
};

export const HOME_SUBTITLE = {
  'hidden-gems': 'Loved by the few who found them',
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

/**
 * The names of the day's moments, their labels (`MomentLabel`): the loaded
 * sections and their placeholders draw the same words (the kind is known
 * before the data is).
 */
export const FEATURE_TITLE: Readonly<
  Record<Exclude<Feature['kind'], 'countdown'>, string>
> = {
  archive: 'From the archive',
  binge: 'Binge calculator',
  'did-you-know': 'Did you know',
  stills: 'One season in stills',
};

/** The Countdown's name (it takes the feature's slot): its label and its placeholder's */
export const COUNTDOWN_TITLE = 'Next big premiere';

export const TOY_TITLE: Readonly<Record<ToyKind, string>> = {
  'connected-by': 'Connected by',
  /** no title above the card: its heading line names it; this is its accessible name */
  versus: 'Versus',
  'whats-on': 'What’s on',
  'where-set': 'Where are they set?',
};

/** A card's button to its series: "Open The Wire" */
export const openLabel = (title: string) => `Open ${title}`;
