import { pluralCapped } from '@/lib/format/text';

/**
 * Static titles and descriptions for the Discover hub shell.
 * Shared across web and native clients in a plain server-safe module.
 */

export const DISCOVER_PAGE_TITLE = 'Discover';

export const DISCOVER_PAGE_DESCRIPTION =
  'Browse TV by how long it is, when it was made, where it’s from, its language, its network, its themes and its genre.';

export const DISCOVER_HUB_SUBTITLE =
  'Six ways into every series, and our all-time favourites. Every tile opens its own page.';

export const DISCOVER_SECTIONS = {
  allTimeFavourites: {
    description: 'Our curated list, in order',
    id: 'all-time-favourites',
    title: 'All-time favourites',
  },
  countryAndLanguage: {
    description: 'Where a series was made, and the language it was made in.',
    id: 'country-and-language',
    title: 'Country and language',
  },
  decade: {
    desktop:
      'By the decade a series first aired, oldest on the left. Before 1990 opens every older decade.',
    id: 'decade',
    phone:
      'By the decade a series first aired. Opens at now; swipe back in time.',
    title: 'Decade',
  },
  duration: {
    desktop:
      'Four lengths on one ruler, shortest first; a wider tile is a longer watch. Ended series sit apart.',
    id: 'duration',
    phone: 'Shortest first; a wider tile is a longer watch.',
    title: 'Duration',
  },
  /** Today's network Essentials, opening the Network section */
  essentials: {
    id: 'essentials',
    title: 'Essentials',
  },
  genre: {
    desktopNote:
      'Width follows the number of series (√), one scale for all fifteen',
    id: 'genre',
    phone: 'The wider the tile, the more series.',
    title: 'Genre',
  },
  goDeeper: {
    description:
      'Keep exploring: rabbit holes from this week’s trending series.',
    id: 'go-deeper',
    title: 'Go deeper',
  },
  network: {
    actionLabel: 'All',
    description: 'The channel or service that first showed it.',
    id: 'network',
    title: 'Network',
  },
  theme: {
    description: 'Themes from TMDB’s keywords, five we keep coming back to.',
    id: 'theme',
    title: 'Theme',
  },
} as const;

/** The Country and Language halves of their shared section, each its own name */
export const WHERE_HALVES = {
  country: 'Country',
  language: 'Language',
} as const;

/** Essentials' "All" link from md: "All 1,234 series" (its logo names the network) */
export const essentialsAll = (total: number): string =>
  `All ${pluralCapped(total, 'series')}`;

/** A phone's Essentials "All" row, which names the network: "All 99 FX series" */
export const essentialsAllNamed = (total: number, network: string): string =>
  `All ${pluralCapped(total, `${network} series`)}`;

/** Over Essentials' title */
export const ESSENTIALS_KICKER = 'Today’s network, a different one each day';

/** A Go deeper card's kind, as its label names it */
export const GO_DEEPER_KIND = {
  creator: 'Creator',
  network: 'Network',
  theme: 'Theme',
} as const;

/** A Go deeper card's kicker: where its trending series stands this week */
export const goDeeperKicker = (rank: number): string => `No. ${rank} this week`;

/** A Go deeper card's button: "HBO · 120 series" */
export const goDeeperOpen = (name: string, total: number): string =>
  `${name} · ${pluralCapped(total, 'series')}`;
