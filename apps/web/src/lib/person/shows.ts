import type {
  Person,
  PersonCareerRow,
  PersonShow,
  PersonShows,
} from '@tvseri.es/schemas';
import { crewWork, plural } from '@tvseri.es/utils';
import showPath from '@/lib/routing/showPath';

import { formatMonthDay, yearSpan } from './format';

/**
 * The Shows list: cast and crew merged, an Upcoming group first and "As
 * himself" folded at the end. Only what a row draws crosses to the client.
 */

export const SHOW_FILTERS = ['all', 'series', 'guest', 'crew'] as const;
export type ShowFilter = (typeof SHOW_FILTERS)[number];

export const FILTER_LABELS: Readonly<Record<ShowFilter, string>> = {
  all: 'All',
  crew: 'Behind the camera',
  guest: 'Guest roles',
  series: 'Series',
};

export type ShowRowView = Readonly<{
  id: number;
  href: string;
  name: string;
  /** "2008–2013", "2022", "No date yet" */
  years: string;
  /** Characters; "Role not listed" when TMDB has none */
  role: string;
  voice: boolean;
  /** "Director, executive producer" */
  crew: string;
  /** Only crew credits: the line is the crew work, no episodes */
  crewOnly: boolean;
  /** "62 episodes"; null for crew-only rows */
  episodes: string | null;
  /** The filter pills the row is in */
  series: boolean;
  guest: boolean;
  behind: boolean;
  /** Upcoming: "In development" or "Premieres Jun 12" */
  when?: string;
}>;

export type ShowsView = Readonly<{
  total: number;
  counts: Readonly<Record<ShowFilter, number>>;
  upcoming: ReadonlyArray<ShowRowView>;
  shows: ReadonlyArray<ShowRowView>;
  self: ReadonlyArray<ShowRowView>;
  /** "As himself", "As herself", "As themselves" */
  selfLabel: string;
}>;

/** A voice or narration credit: the mic instead of the person */
export const VOICE_ROLE = /\bvoice\b|narrator/i;

export const inFilter = (row: ShowRowView, filter: ShowFilter) =>
  filter === 'all'
    ? true
    : filter === 'series'
      ? row.series
      : filter === 'guest'
        ? row.guest
        : row.behind;

function toRow(
  show: PersonShow,
  spans: ReadonlyMap<number, PersonCareerRow>,
): ShowRowView {
  const span = spans.get(show.id);
  const years = show.upcoming
    ? show.upcoming.state === 'dated' && show.year
      ? String(show.year)
      : 'No date yet'
    : span
      ? yearSpan(span.startYear, span.endYear)
      : show.year
        ? String(show.year)
        : '';
  const crewOnly = !show.isCast && show.isCrew;
  return {
    behind: show.isCrew,
    crew: crewWork(show.crewJobs, show.jobs),
    crewOnly,
    episodes:
      crewOnly || show.episodeCount === 0
        ? null
        : plural(show.episodeCount, 'episode'),
    guest: show.isGuest,
    href: showPath(show.id, show.slug),
    id: show.id,
    name: show.name,
    role: show.isCast
      ? show.characters.join(' / ') || 'Role not listed'
      : show.role,
    series: show.isCast && !show.isGuest,
    voice: show.isVoice || VOICE_ROLE.test(show.role),
    years,
    ...(show.upcoming && {
      when:
        show.upcoming.state === 'dated' && show.upcoming.date
          ? `Premieres ${formatMonthDay(show.upcoming.date)}`
          : 'In development',
    }),
  };
}

const SELF: Readonly<Record<NonNullable<Person['gender']>, string>> = {
  female: 'As herself',
  male: 'As himself',
  'non-binary': 'As themselves',
};

export function buildShows(
  shows: PersonShows,
  careerRows: ReadonlyArray<PersonCareerRow>,
  gender?: Person['gender'],
): ShowsView {
  const spans = new Map(careerRows.map((row) => [row.id, row]));
  const upcoming = shows.upcoming.map((show) => toRow(show, spans));
  // Newest last year first (sorts by the end of each span), then
  // the newer show; undated last
  const lastYear = (show: PersonShow) =>
    spans.get(show.id)?.endYear ?? show.year ?? Number.NEGATIVE_INFINITY;
  const ordered = [...shows.shows].sort(
    (a, b) =>
      lastYear(b) - lastYear(a) ||
      (b.firstAirDate ?? '').localeCompare(a.firstAirDate ?? ''),
  );
  const rows = ordered.map((show) => toRow(show, spans));
  // One source for every count: the past shows (announced work is its own
  // group and never counts)
  const count = (filter: ShowFilter) =>
    rows.filter((row) => inFilter(row, filter)).length;
  return {
    counts: {
      all: rows.length,
      crew: count('crew'),
      guest: count('guest'),
      series: count('series'),
    },
    self: shows.self.map((show) => toRow(show, spans)),
    selfLabel: gender ? SELF[gender] : 'As themselves',
    shows: rows,
    total: rows.length,
    upcoming,
  };
}

/** Rows the Series list shows before Show all */
export const SHOW_PREVIEW = 6;

/** "Show all 69 series" */
export const showAllLabel = (count: number) => `Show all ${count} series`;

/** "46 talk shows, award shows and documentaries": the self fold's summary */
export const selfSummary = (count: number) =>
  `${count} talk shows, award shows and documentaries`;

/**
 * The filter pills: All, then each filter with rows. None for a person with
 * only "as herself" credits: the fold is the section, no filter over an
 * empty list
 */
export const visibleFilters = (
  counts: ShowsView['counts'],
): ReadonlyArray<ShowFilter> =>
  counts.all === 0
    ? []
    : SHOW_FILTERS.filter((id) => id === 'all' || counts[id] > 0);
