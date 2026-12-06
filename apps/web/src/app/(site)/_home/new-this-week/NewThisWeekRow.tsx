import type { NewRelease } from '@tvseri.es/schemas';
import { useId } from 'react';

import { Ghost, Line, PULSE } from '@/components/ui/ghost/ghosts';
import { ROW_RAIL } from '@/components/ui/row/Row';
import RowArrows from '@/components/ui/row/RowArrows';
import RowFrame from '@/components/ui/row/RowFrame';
import RowHeader from '@/components/ui/row/RowHeader';
import RowScrollRestore from '@/components/ui/row/RowScrollRestore';
import PosterTile from '@/components/ui/tile/PosterTile';
import WatchedOverlay from '@/components/ui/tile/WatchedOverlay';
import cn from '@/lib/cn';
import { HOME_TITLE } from '@/lib/home/homeCopy';
import { copyId, type RowCopy } from '../SharedRow';
import LeadTile from './LeadTile';
import { ID, LEAD_COLUMN, LEAD_HEIGHT, LEAD_WIDTH } from './layout';

const TITLE = HOME_TITLE['new-this-week'];

/** The placeholder's title id (it stands in for either copy, one at a time) */

/** A tile's place in the rail, as `Row` gives it */
const SLOT = 'shrink-0 snap-start';
const POSTER_SLOT = cn(SLOT, 'w-(--row-tile)');
const LEAD_SLOT = cn(SLOT, LEAD_WIDTH);

/**
 * A poster row (Top Picks' geometry, header and arrows) whose first tile, the
 * lead, is wide. Built from `Row`'s parts, because `Row` gives every tile one
 * width. Without a backdrop on the first show there is no lead and every tile
 * is a poster.
 */
export default function NewThisWeekRow({
  copy = 'shared',
  items,
}: Readonly<{
  /** which copy of Home's shared row (`copyId`); one copy elsewhere */
  copy?: RowCopy;
  items: ReadonlyArray<NewRelease>;
}>) {
  const id = copyId(ID, copy);
  const titleId = `${id}-title`;
  const railId = `${id}-rail`;
  const [first, ...others] = items;
  const lead = first?.series.backdropImage ? first : undefined;
  const posters = lead ? others : items;
  return (
    <RowFrame
      inset="page"
      look="home"
      name={ID}
      tiles="poster"
      titleId={titleId}
    >
      <RowHeader title={TITLE} titleId={titleId}>
        <RowArrows railId={railId} title={TITLE} />
      </RowHeader>
      <ul className={ROW_RAIL} id={railId} role="list">
        {lead ? (
          <li className={LEAD_SLOT} key={lead.series.id}>
            <LeadTile release={lead} />
          </li>
        ) : null}
        {posters.map(({ series }) => (
          <li className={POSTER_SLOT} key={series.id}>
            <PosterTile
              id={series.id}
              overlay={<WatchedOverlay id={series.id} />}
              poster={series.posterImage}
              slug={series.slug}
              title={series.title}
            />
          </li>
        ))}
      </ul>
      <RowScrollRestore railId={railId} restoreKey={id} />
    </RowFrame>
  );
}

/** Enough posters after the lead to fill the widest row */
const GHOST_POSTERS = [0, 1, 2, 3, 4, 5];
const GHOST_LEAD = cn('shrink-0', LEAD_WIDTH, LEAD_COLUMN);
const GHOST_LEAD_PICTURE = cn('w-full rounded-12', LEAD_HEIGHT);

/** The rail's ghosts: the rail's own padding and gaps, one pulsing layer */
const GHOST_RAIL = cn(
  'flex items-start gap-(--row-gap) overflow-hidden pt-[var(--row-rail-pt,24px)] pr-(--row-end) pb-6 pl-(--row-start)',
  PULSE,
);

export function NewThisWeekSkeleton() {
  // Home holds both copies of a shared row while they load: one id each
  const titleId = useId();
  return (
    <RowFrame
      aria-busy
      inset="page"
      look="home"
      name={ID}
      tiles="poster"
      titleId={titleId}
    >
      <RowHeader title={TITLE} titleId={titleId} />
      <div aria-hidden className={GHOST_RAIL}>
        <span className={GHOST_LEAD}>
          <Ghost className={GHOST_LEAD_PICTURE} />
          <Line className="h-5" width="w-2/3" />
        </span>
        {GHOST_POSTERS.map((index) => (
          <span className="w-(--row-tile) shrink-0" key={index}>
            <Ghost className="aspect-2/3 w-full rounded-(--tile-radius)" />
          </span>
        ))}
      </div>
    </RowFrame>
  );
}
