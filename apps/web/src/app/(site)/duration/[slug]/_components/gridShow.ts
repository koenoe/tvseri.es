import { formatRuntime } from '@tvseri.es/utils';

import type { DurationTileShow } from '../../../_discover/data/duration';
import type { GridShow } from '../../../_discover/landing/showGrid';

export const toGridShow = (show: DurationTileShow): GridShow => ({
  id: show.id,
  poster: show.poster,
  runtime: formatRuntime(show.minutes),
  slug: show.slug,
  title: show.title,
});
