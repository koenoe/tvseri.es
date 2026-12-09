import { isUnavailable } from '@/lib/cache/unavailable';

import { getGenreCounts } from '@/lib/discover/hub/rows';
import GenreMasonry from './GenreMasonry';

/** Without their counts every tile still opens its landing */
export default async function GenreTiles() {
  const found = await getGenreCounts();
  return <GenreMasonry counts={isUnavailable(found) ? null : found} />;
}
