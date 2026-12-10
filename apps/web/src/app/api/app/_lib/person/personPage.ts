import 'server-only';

import type { AppPersonPage, Person } from '@tvseri.es/schemas';

import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';
import { foldOf } from '@/lib/fold';
import { awardCards, awardsLine } from '@/lib/person/awards';
import type { CareerView } from '@/lib/person/career';
import { lifeFacts, occupationOf } from '@/lib/person/facts';
import {
  childrenLine,
  type FamilyPerson,
  spouseLine,
} from '@/lib/person/family';
import { allSeriesLabel } from '@/lib/person/format';
import { type PersonLinksView, personLinks } from '@/lib/person/links';
import {
  loadCareerView,
  loadCollaborators,
  loadFamilyAndAwards,
  loadKnownFor,
  loadLinks,
  loadShows,
  loadShowsView,
} from '@/lib/person/loaders';
import { nameFitEm } from '@/lib/person/nameFit';
import {
  FILTER_LABELS,
  SHOW_PREVIEW,
  type ShowRowView,
  type ShowsView,
  selfSummary,
  showAllLabel,
  visibleFilters,
} from '@/lib/person/shows';
import { hasTvCredits } from '@/lib/person/tvCredits';
import personPath from '@/lib/routing/personPath';

import { degradedIf } from '../appRoute';
import { settled } from '../discover/parts';

type State = AppPersonPage['knownFor']['state'];

/** A section's state from its read: failed, nothing to draw, or drawn */
const stateOf = (failed: boolean, drawn: boolean): State =>
  failed ? 'failed' : drawn ? 'ok' : 'absent';

const familyPerson = (person: FamilyPerson) => ({
  id: person.id ?? null,
  name: person.name,
});

const appLinks = ({ imdb, socials }: PersonLinksView) => ({
  imdb,
  socials: [...socials],
});

/** A Series row as the app draws it: no link, the series' id opens it */
export const appShowRow = (row: ShowRowView) => ({
  behind: row.behind,
  crew: row.crew,
  crewOnly: row.crewOnly,
  episodes: row.episodes,
  guest: row.guest,
  id: row.id,
  name: row.name,
  role: row.role,
  series: row.series,
  voice: row.voice,
  when: row.when ?? null,
  years: row.years,
});

function careerPart(
  view: CareerView | null | Unavailable,
  shows: ShowsView | null | Unavailable,
  tvCredits: boolean,
): AppPersonPage['career'] {
  if (!tvCredits) {
    return { all: null, chart: null, state: 'absent' };
  }
  if (isUnavailable(view)) {
    return { all: null, chart: null, state: 'failed' };
  }
  if (!view) {
    return { all: null, chart: null, state: 'absent' };
  }
  const series = shows && !isUnavailable(shows) ? shows.counts.series : 0;
  return {
    all: series > 0 ? allSeriesLabel(series, 'short') : null,
    chart: {
      axis: { phone: [...view.axis.phone], wide: [...view.axis.desktop] },
      grid: [...view.grid],
      guest: view.guest
        ? {
            count: view.guest.count,
            label: view.guest.aria,
            ticks: [...view.guest.ticks],
            years: view.guest.years,
          }
        : null,
      // The key lists only marks on screen: none over guest ticks alone
      key: view.rows.length + view.upcoming.length > 0,
      marker: view.marker,
      rows: view.rows.map((row) => ({
        bar: row.bar,
        episodes: row.episodes,
        id: row.id,
        label: `${row.name}${row.details}`,
        name: row.name,
        role: row.role,
        runs: [...row.runs],
        voice: row.voice,
        weight: row.weight,
        years: row.years,
      })),
      upcoming: view.upcoming.map((row) => ({
        bar: row.bar,
        date: row.date,
        id: row.id,
        label: `${row.name}${row.details}`,
        name: row.name,
        role: row.role,
        when: row.when,
      })),
    },
    state: 'ok',
  };
}

function seriesPart(
  view: ShowsView | null | Unavailable,
  tvCredits: boolean,
): AppPersonPage['series'] {
  const none = {
    filters: [],
    preview: SHOW_PREVIEW,
    rows: [],
    self: null,
    upcoming: [],
  };
  if (!tvCredits) {
    return { ...none, state: 'absent' };
  }
  if (isUnavailable(view)) {
    return { ...none, state: 'failed' };
  }
  if (!view || view.total + view.self.length === 0) {
    return { ...none, state: 'absent' };
  }
  return {
    filters: visibleFilters(view.counts).map((id) => ({
      count: view.counts[id],
      fold: foldOf(view.counts[id] - SHOW_PREVIEW),
      id,
      label: FILTER_LABELS[id],
      showAll: showAllLabel(view.counts[id]),
    })),
    preview: SHOW_PREVIEW,
    rows: view.shows.map(appShowRow),
    self:
      view.self.length > 0
        ? {
            count: view.self.length,
            label: view.selfLabel,
            summary: selfSummary(view.self.length),
          }
        : null,
    state: 'ok',
    upcoming: view.upcoming.map(appShowRow),
  };
}

/**
 * The person page as it is for everyone, from the page's cached reads, in
 * its words. Each section stands alone, as the web's `GuardedSection`: one
 * whose read failed is `failed`, and the answer only lives the outage life.
 */
export async function toAppPersonPage(person: Person): Promise<AppPersonPage> {
  const { id } = person;
  const [shows, knownFor, career, showsView, links, collaborators, wikidata] =
    await Promise.all([
      settled(loadShows(id)),
      settled(loadKnownFor(id)),
      settled(loadCareerView(id, person.deathdate)),
      settled(loadShowsView(id, person.gender)),
      settled(loadLinks(id)),
      settled(loadCollaborators(id)),
      settled(loadFamilyAndAwards(id)),
    ]);
  const tvCredits = hasTvCredits(shows);
  const life = lifeFacts(person);
  const occupation = occupationOf(shows, person.knownForDepartment);
  // Wikidata down: the lines leave, Awards says it failed
  const known = isUnavailable(wikidata)
    ? { awards: null, family: null }
    : wikidata;
  const spouse = spouseLine(known.family);
  const children = childrenLine(known.family);
  const cards = awardCards(known.awards);
  const collaboratorsFailed = tvCredits && isUnavailable(collaborators);
  const people =
    tvCredits && !isUnavailable(collaborators) ? collaborators : [];
  const tiles = isUnavailable(knownFor) ? [] : knownFor;

  const answer: AppPersonPage = {
    awards: {
      cards: cards.map((card) => ({ ...card })),
      more:
        known.awards && cards.length > 0 && known.awards.total > 1
          ? `All ${known.awards.total}`
          : null,
      state: stateOf(isUnavailable(wikidata), cards.length > 0),
    },
    biography: person.biography?.trim() ?? '',
    career: careerPart(career, showsView, tvCredits),
    collaborators: {
      people: people.map((face) => ({
        id: face.id,
        image: face.image,
        label: face.aria,
        name: face.name,
        role: face.role,
      })),
      state: stateOf(collaboratorsFailed, people.length > 0),
    },
    facts: [
      ...life.facts,
      ...(occupation ? [{ icon: 'briefcase' as const, text: occupation }] : []),
    ],
    family: {
      awards: awardsLine(known.awards) ?? null,
      children: children
        ? { label: children.label, people: children.people.map(familyPerson) }
        : null,
      spouse: spouse
        ? { person: familyPerson(spouse.spouse), years: spouse.years }
        : null,
    },
    id,
    image: person.image,
    knownFor: {
      items: tiles.map((tile) => ({
        id: tile.id,
        kind: tile.href ? 'series' : 'film',
        label: tile.aria,
        line1: tile.line1,
        line2: tile.line2,
        poster: tile.poster,
        title: tile.title,
      })),
      state: stateOf(isUnavailable(knownFor), tiles.length > 0),
    },
    lifeYears: life.years ?? null,
    links: appLinks(
      personLinks(
        isUnavailable(links) ? [] : links,
        person.imdbId,
        person.name,
      ),
    ),
    name: person.name,
    nameFit: nameFitEm(person.name),
    path: personPath(id, person.slug),
    series: seriesPart(showsView, tvCredits),
  };
  const degraded = [
    shows,
    knownFor,
    career,
    showsView,
    links,
    collaborators,
    wikidata,
  ].some(isUnavailable);
  return degradedIf(answer, degraded);
}
