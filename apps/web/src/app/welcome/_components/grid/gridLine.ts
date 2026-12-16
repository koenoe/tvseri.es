import type { AppWelcome } from '@tvseri.es/schemas';

import { fill } from '@/lib/welcome/copy';

import type { Grid } from '../../_lib/useSuggestions';
import type { SearchState } from '../../_lib/useWelcomeSearch';
import { welcomeGridLine } from '../layout';

export type GridLine = Readonly<{
  /** Centred over a short set (`welcomeGridLine`) */
  align?: string;
  /** Drawn over the grid; read only otherwise */
  shown: boolean;
  text: string;
}>;

/** What the grid's status line says: searching, the count, or what went wrong */
export function gridLine(
  trimmed: string,
  search: SearchState,
  grid: Grid,
  welcome: AppWelcome,
): GridLine {
  if (!trimmed) {
    return grid.status === 'error' && grid.items.length === 0
      ? { shown: false, text: welcome.search.suggestionsFailed }
      : { shown: false, text: '' };
  }
  switch (search.kind) {
    case 'loading':
      return { shown: search.ghosts, text: welcome.search.searching };
    case 'offline':
      return { shown: false, text: welcome.search.offline };
    case 'error':
      return { shown: false, text: welcome.search.error };
    case 'results': {
      const count = search.items.length;
      if (count === 0) {
        return {
          shown: false,
          text: fill(welcome.grid.noResults, { q: trimmed }),
        };
      }
      const text =
        count === 1
          ? welcome.search.result
          : fill(welcome.search.results, { n: count });
      return { align: welcomeGridLine(count), shown: true, text };
    }
    default:
      return { shown: false, text: '' };
  }
}
