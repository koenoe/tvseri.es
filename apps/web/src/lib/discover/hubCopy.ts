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
