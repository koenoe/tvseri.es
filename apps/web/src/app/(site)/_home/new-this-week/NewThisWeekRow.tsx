import type { NewRelease } from '@tvseri.es/schemas';
import { useId } from 'react';

import { Ghost, Line } from '@/components/ui/ghost/ghosts';
import Row from '@/components/ui/row/Row';
import RowSkeleton from '@/components/ui/row/RowSkeleton';
import { titleArt } from '@/components/ui/title/titleArtSpec';
import cn from '@/lib/cn';
import { HOME_TITLE } from '@/lib/home/homeCopy';
import { copyId, type RowCopy } from '../SharedRow';
import {
  RELEASE_ART,
  RELEASE_BESIDE_POSTER,
  RELEASE_FRAME,
  RELEASE_POSTER,
} from './layout';
import ReleaseTile from './ReleaseTile';

const ID = 'new-this-week';
const TITLE = HOME_TITLE['new-this-week'];

export default function NewThisWeekRow({
  copy = 'shared',
  items,
}: Readonly<{
  /** which copy of Home's shared row (`copyId`); one copy elsewhere */
  copy?: RowCopy;
  items: ReadonlyArray<NewRelease>;
}>) {
  const id = copyId(ID, copy);
  return (
    <Row id={id} look="home" name={ID} tiles="picture" title={TITLE}>
      {items.map((release) => (
        <ReleaseTile key={release.series.id} release={release} />
      ))}
    </Row>
  );
}

const GHOST_FRAME = cn(RELEASE_FRAME, 'bg-white/5');
/** The tile's foot: the logo's line and the facts' */
const GHOST_FOOT = cn(titleArt(RELEASE_ART).foot, RELEASE_BESIDE_POSTER);

const TILE_GHOST = (
  <span className={GHOST_FRAME}>
    <Ghost className={RELEASE_POSTER} />
    <span className={GHOST_FOOT}>
      <Ghost className="h-7 w-3/5 rounded-6" />
      <Line className="h-5 w-full" width="w-4/5" />
    </span>
  </span>
);

export function NewThisWeekSkeleton() {
  // Home holds both copies of a shared row while they load: one id each
  const id = useId();
  return (
    <RowSkeleton
      id={id}
      look="home"
      name={ID}
      tileGhost={TILE_GHOST}
      tiles="picture"
      title={TITLE}
    />
  );
}
