import type { ConnectedPath, LibraryIds, TvSeries } from '@tvseri.es/schemas';
import { rotationIndex } from '@tvseri.es/utils';

/**
 * Connected by's paths read as shows (plain, no server-only: unit-tested):
 * a path's two ends and where a viewer's path starts.
 */

const showsOf = (path: ConnectedPath): TvSeries[] =>
  path.nodes.flatMap((node) => (node.type === 'show' ? [node.series] : []));

/** The show a path starts at */
export const startOf = (path: ConnectedPath): TvSeries | undefined =>
  showsOf(path)[0];

/** The show a path ends at: the one to discover */
export const endOf = (path: ConnectedPath): TvSeries | undefined =>
  showsOf(path).at(-1);

/**
 * The viewer's start: one of their finished shows, a different one each
 * day (date-pure, so the day's paths are one shared read); without one a
 * favourite, then a show in progress; none for an empty library.
 */
export function viewerStart(ids: LibraryIds, day: string): number | undefined {
  for (const pool of [ids.watched, ids.favorites, ids.inProgress]) {
    if (pool.length > 0) {
      return pool[rotationIndex(day, pool.length, 'connected-start')];
    }
  }
  return undefined;
}
