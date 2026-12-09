import { plural } from '@tvseri.es/utils';

/**
 * Words every Discover landing shares, for the web's landings and the
 * app's answers alike (a plain server-safe module, like `hubCopy`).
 */

type LandingKind =
  | 'country'
  | 'decade'
  | 'duration'
  | 'genre'
  | 'language'
  | 'network'
  | 'theme';

/**
 * The hero's crumb after "Discover": the kind, plural, and where its list
 * lives (plain text without one; a length's is the hub's Duration section)
 */
export const LANDING_CRUMB: Readonly<
  Record<LandingKind, Readonly<{ href?: string; label: string }>>
> = {
  country: { href: '/country', label: 'Countries' },
  decade: { href: '/decade', label: 'Decades' },
  duration: { href: '/discover#duration', label: 'Duration' },
  genre: { label: 'Genres' },
  language: { href: '/language', label: 'Languages' },
  network: { href: '/network', label: 'Networks' },
  theme: { label: 'Themes' },
};

/** Where to start's title */
export const START_TITLE = 'Where to start';

type StartKind = 'favourite' | 'long-haul' | 'night' | 'weekend';

/** Where to start's kicker per pick; a landing may word one its own way */
export const START_KICKER: Readonly<Record<StartKind, string>> = {
  favourite: 'Everyone’s favourite',
  'long-haul': 'The long haul',
  night: 'A night',
  weekend: 'A weekend',
};

export type StartKickers = Readonly<Partial<Record<StartKind, string>>>;

export const startKicker = (kind: StartKind, kickers?: StartKickers): string =>
  kickers?.[kind] ?? START_KICKER[kind];

/** A pick's episodes ("8 episodes"); null when TMDB has none */
export const startEpisodes = (episodes: number): string | null =>
  episodes > 0 ? plural(episodes, 'episode') : null;
