import RowFrame from '@/components/ui/row/RowFrame';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import CaptionGhost from '@/components/ui/tile/caption/CaptionGhost';
import { GRID_CELL } from '@/components/ui/tile/grid/tileGrid';
import { POSTER_TILE } from '@/components/ui/tile/PosterTile';
import cn from '@/lib/cn';

import ShowGridList from './ShowGridList';
import { type GridShow, SHOW_GRID } from './showGrid';

type Props = Readonly<{
  /** unique on the page; the same id as the skeleton's */
  id: string;
  /** the page after `shows`, null when the list ends there */
  nextCursor: string | null;
  /** reads the page at a cursor (a server action): `{ items, nextCursor }` */
  readPage: (cursor: string) => Promise<unknown>;
  /** the first page */
  shows: ReadonlyArray<GridShow>;
  /** names the section for screen readers: the page's own heading already names the list */
  title: string;
}>;

/** The frame is a poster row's, so the grid sits on the page's edges; with no header of its own it starts at the section's top */
const BODY = 'pr-(--row-end) pb-6 pl-(--row-start)';

/**
 * A landing's all-shows grid: every show of a list as poster, title and meta-line tiles with
 * the Watched label, as the Library draws its shelves (`ShowGridList`): the first
 * page from the server, the rest read as the reader scrolls. It takes a poster row's frame (so it
 * sits in the page's rhythm and its edges), and `LandingShowGridSkeleton`
 * stands in for it while it streams. Put it in a `GuardedSection`.
 */
export default function LandingShowGrid({
  id,
  nextCursor,
  readPage,
  shows,
  title,
}: Props) {
  const titleId = `${id}-title`;
  return (
    <RowFrame
      inset="page"
      look="landing"
      name="landing-grid"
      tiles="poster"
      titleId={titleId}
    >
      <h2 className="sr-only" id={titleId}>
        {title}
      </h2>
      <div className={BODY}>
        <ShowGridList
          nextCursor={nextCursor}
          readPage={readPage}
          shows={shows}
        />
      </div>
    </RowFrame>
  );
}

/** Two rows of ghost tiles (poster, title, meta line) in the grid's own cells */
const GHOSTS = Array.from({ length: 12 }, (_, i) => i);

const POSTER_GHOST = cn('block aspect-2/3 rounded-10', GHOST_FILL);
/** The meta line's bar: a runtime ("4h 48m") is short */
const RUNTIME_BAR = cn('h-3 w-1/4 rounded-6', GHOST_FILL);
const ghostTile = (
  <span className={POSTER_TILE}>
    <span className={POSTER_GHOST} />
    <CaptionGhost fill={GHOST_FILL}>
      <span className={RUNTIME_BAR} />
    </CaptionGhost>
  </span>
);

export function LandingShowGridSkeleton({
  id,
  title,
}: Readonly<{
  id: string;
  title: string;
}>) {
  const titleId = `${id}-title`;
  const grid = `${SHOW_GRID} animate-ghost`;
  return (
    <RowFrame
      aria-busy
      inset="page"
      look="landing"
      name="landing-grid"
      tiles="poster"
      titleId={titleId}
    >
      <h2 className="sr-only" id={titleId}>
        {title}
      </h2>
      <div className={BODY}>
        <ul aria-hidden className={grid}>
          {GHOSTS.map((i) => (
            <li className={GRID_CELL} key={i}>
              {ghostTile}
            </li>
          ))}
        </ul>
      </div>
    </RowFrame>
  );
}
