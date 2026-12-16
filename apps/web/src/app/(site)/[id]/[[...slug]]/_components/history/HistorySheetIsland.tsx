'use client';

import { createLoader } from '@/lib/lazy/createLoader';
import { useLoader } from '@/lib/lazy/useLoader';
import useOpenedOnce from '@/lib/lazy/useOpenedOnce';
import { toNumberParam } from '@/lib/series/numberParam';
import { useShow } from '../../_lib/ShowProvider';
import { closeHistory } from '../../_lib/urlState';
import useShowQuery from '../../_lib/useShowQuery';

/**
 * Client only, like the episode modal (a plain loader, not `next/dynamic`: a
 * chunk that failed to load is tried again on the next opening): the sheet reads the viewer's marks,
 * which the page's holes seed as they stream in, so a server render of it
 * (`?history` on a hard load) would draw 0% where the browser, hydrating
 * after the holes, draws the real progress (a hydration mismatch).
 */
const sheet = createLoader(() =>
  import('./HistorySheet').then((module) => module.default),
);

/**
 * Starts loading the sheet's chunk (the progress line's hover, focus or first
 * touch), so its first opening slides in at once instead of waiting for it.
 */
export function preloadHistorySheet() {
  sheet.preload();
}

/**
 * The watch-history sheet's URL island (`?history`, `&season=N`; `/track/…`
 * redirects here). The sheet's code loads only once it first opens (in the
 * browser), then stays mounted so closing plays its exit.
 */
export default function HistorySheetIsland() {
  const params = useShowQuery(useShow().id);
  const open = params.has('history');
  const season = toNumberParam(params.get('season'));
  const opened = useOpenedOnce(open);
  // a failed chunk leaves it closed; the next opening loads it again
  const [HistorySheet] = useLoader(sheet, open);
  if (!opened || !HistorySheet) {
    return null;
  }
  return <HistorySheet onClose={closeHistory} open={open} season={season} />;
}
