import { formatRuntime } from '@tvseri.es/utils';

import type { DurationTileShow } from '../../../_discover/data/duration';
import type { GridShow } from '../../../_discover/landing/showGrid';

/** A show as the all-shows grid draws it: its poster, title and total runtime ("4h 48m") */
export const toGridShow = (show: DurationTileShow): GridShow => ({
  id: show.id,
  poster: show.poster,
  runtime: formatRuntime(show.minutes),
  slug: show.slug,
  title: show.title,
});
