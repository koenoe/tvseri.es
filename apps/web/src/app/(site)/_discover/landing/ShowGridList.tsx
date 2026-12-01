'use client';

import { memo } from 'react';

import InfiniteScroll from '@/components/ui/pagination/InfiniteScroll';
import PaginationNotice from '@/components/ui/pagination/PaginationNotice';
import GridPoster from '@/components/ui/tile/grid/GridPoster';
import TileText from '@/components/ui/tile/grid/TileText';
import {
  EAGER,
  GRID_CELL,
  GRID_TILE,
  GRID_TILE_LINK,
} from '@/components/ui/tile/grid/tileGrid';
import TileLink from '@/components/ui/tile/TileLink';
import WatchedOverlay from '@/components/ui/tile/WatchedOverlay';
import usePaginated from '@/lib/pagination/usePaginated';
import showPath from '@/lib/routing/showPath';
import { type GridShow, SHOW_GRID, SHOW_GRID_SIZES } from './showGrid';

type Props = Readonly<{
  /** the page after `shows`, null when the list ends there */
  nextCursor: string | null;
  /** reads the page at a cursor (a server action): `{ items, nextCursor }`, null on a failure */
  readPage: (cursor: string) => Promise<unknown>;
  /** the first page */
  shows: ReadonlyArray<GridShow>;
}>;

const idOf = (show: GridShow) => show.id;

/** The tile's facts as `TileText` draws them: the runtime, with its clock */
const metaOf = (show: GridShow) =>
  show.runtime ? [{ kind: 'runtime', text: show.runtime } as const] : [];

function ShowTile({
  eager,
  show,
}: Readonly<{ eager: boolean; show: GridShow }>) {
  const href = showPath(show.id, show.slug);
  const text = { code: null, meta: metaOf(show), title: show.title };
  const overlay = <WatchedOverlay id={show.id} />;
  return (
    <li className={GRID_CELL}>
      <div className={GRID_TILE}>
        <TileLink className={GRID_TILE_LINK} href={href}>
          <GridPoster
            eager={eager}
            overlay={overlay}
            poster={show.poster}
            sizes={SHOW_GRID_SIZES}
            title={show.title}
          />
          <TileText tile={text} />
        </TileLink>
      </div>
    </li>
  );
}

const MemoShowTile = memo(ShowTile);
MemoShowTile.displayName = 'ShowTile';

/**
 * The all-shows grid, as the Library's: tiles with the poster over the
 * title and one meta line, the Watched label on a poster the viewer has
 * seen, and the next page read when the reader is two rows from the end
 * (`InfiniteScroll`), until every show is here. The first page comes from
 * the server; Back keeps what was loaded (`usePaginated`).
 */
export default function ShowGridList({ nextCursor, readPage, shows }: Props) {
  const { canLoadMore, items, loadMore, status } = usePaginated<GridShow>({
    getId: idOf,
    initialCursor: nextCursor,
    initialItems: shows,
    readPage,
    restoreKey: 'show-grid',
  });
  return (
    <InfiniteScroll
      hasMore={canLoadMore}
      loadMore={loadMore}
      margin="0px 0px 600px 0px"
    >
      <ul className={SHOW_GRID}>
        {items.map((show, index) => (
          <MemoShowTile eager={index < EAGER} key={show.id} show={show} />
        ))}
      </ul>
      <PaginationNotice onRetry={loadMore} status={status} />
    </InfiniteScroll>
  );
}
