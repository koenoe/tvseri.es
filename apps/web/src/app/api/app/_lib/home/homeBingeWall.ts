import type { AppBingeWall, BingeWall } from '@tvseri.es/schemas';
import { knownColorOrEmpty } from '@tvseri.es/utils';

import { coversLabel, pickLabel, pickLength } from '@/lib/home/bingeWall/words';
import { firstGenre } from '@/lib/home/genres';
import { openLabel } from '@/lib/home/homeCopy';

import { factsOf, tile } from './homeTile';

/** One of What to binge's walls, with every word that doesn't depend on now */
export const appBingeWall = ({ key, picks }: BingeWall): AppBingeWall => ({
  key,
  picks: picks.map((pick) => {
    const { episodes, minutes, own, series } = pick;
    return {
      episodes,
      label: pickLabel(series.title, pick),
      minutes,
      open: openLabel(series.title),
      own,
      show: tile(series, {
        color: knownColorOrEmpty(series.backdropColor),
        ...factsOf(
          ['length', pickLength(minutes)],
          ['seasons', coversLabel(pick.covers)],
          ['genres', firstGenre(series)],
        ),
      }),
    };
  }),
});
