import 'server-only';

import type { AppPersonMe, Person } from '@tvseri.es/schemas';

import type { ViewerContext } from '@/auth/viewerContext';
import { isUnavailable } from '@/lib/cache/unavailable';
import { fillPieces } from '@/lib/person/career';
import { creditWatched, watchedLine } from '@/lib/person/creditWatched';
import { loadCareerView } from '@/lib/person/loaders';
import { readPersonWatched } from '@/lib/person/watched';

import { AppNotFound } from '../appRoute';
import { settled } from '../discover/parts';

/**
 * The viewer's parts of the person page: the watched line and each series'
 * mark, Career's fills cut on the chart's own positions (the public answer's
 * runs). A failed read of the marks throws, so the app keeps its last
 * answer, never "watched nothing".
 */
export async function answerPersonMe(
  viewer: ViewerContext,
  person: Person,
): Promise<AppPersonMe> {
  const [watched, career] = await Promise.all([
    readPersonWatched(viewer, person.id, person.gender),
    settled(loadCareerView(person.id, person.deathdate)),
  ]);
  if (!watched) {
    throw new AppNotFound();
  }
  const rows = new Map(
    career && !isUnavailable(career)
      ? career.rows.map((row) => [row.id, row.runs])
      : [],
  );
  const line = watchedLine(watched);
  return {
    credits: watched.items.map((item) => {
      const mark = creditWatched(item);
      return {
        complete: mark.complete,
        count: mark.count,
        fill: [...fillPieces(rows.get(item.seriesId) ?? [], mark.fraction)],
        fraction: mark.fraction,
        row: mark.row,
        seriesId: item.seriesId,
        short: mark.short,
        tally: mark.tally,
      };
    }),
    // Nothing watched yet: no line (and Career's key keeps Thicker alone)
    watched:
      watched.episodes > 0
        ? { episodes: line.episodes, series: line.shows }
        : null,
  };
}
