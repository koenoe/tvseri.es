import { lastWatchOf } from '@tvseri.es/utils';

import { parseCode } from './progress';
import type { SeriesBase } from './types';

// Its own module, not progress.ts: every page's marking code imports
// progress, and lastWatchOf's rules would ride along (+4.6 KB gzip, 16 Dec)

/** The view's last watch by the one rule (`lastWatchOf`) */
export const lastWatchIn = (view: SeriesBase) =>
  lastWatchOf(
    Object.entries(view.watched).flatMap(([key, record]) => {
      const ref = parseCode(key);
      return ref ? [{ ...ref, ...record }] : [];
    }),
  );
