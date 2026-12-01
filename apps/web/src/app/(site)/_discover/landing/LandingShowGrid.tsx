import type { Glyph } from '@/components/ui/icon/types';
import RowFrame from '@/components/ui/row/RowFrame';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import RowHeader from '@/components/ui/row/RowHeader';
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
  subtitle?: string;
  subtitleGlyph?: Glyph;
  title: string;
  /** the page's own heading already names the list: the title only names the section for screen readers */
  titleHidden?: boolean;
}>;

/** The grid under its header: the frame is a poster row's, so it sits on the page's edges */
const BODY = 'pt-6 pr-(--row-end) pb-6 pl-(--row-start)';
/** With no header of its own the grid starts at the section's top */
const BODY_HEADLESS = 'pr-(--row-end) pb-6 pl-(--row-start)';

/**
 * A landing's all-shows grid: every show of a list as poster, title and meta-line tiles with
 * the Watched label, as the Library draws its shelves (`ShowGridList`): the first
 * page from the server, the rest read as the reader scrolls. It takes a poster row's frame and header (so it
 * sits in the page's rhythm and its edges), and `LandingShowGridSkeleton`
 * stands in for it while it streams. Put it in a `GuardedSection`.
 */
export default function LandingShowGrid({
  id,
  nextCursor,
  readPage,
  shows,
  subtitle,
  subtitleGlyph,
  title,
  titleHidden = false,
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
      {titleHidden ? (
        <h2 className="sr-only" id={titleId}>
          {title}
        </h2>
      ) : (
        <RowHeader
          subtitle={subtitle}
          subtitleGlyph={subtitleGlyph}
          title={title}
          titleId={titleId}
        />
      )}
      <div className={titleHidden ? BODY_HEADLESS : BODY}>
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
  subtitle,
  subtitleGlyph,
  title,
  titleHidden = false,
}: Readonly<{
  id: string;
  subtitle?: string;
  subtitleGlyph?: Glyph;
  title: string;
  titleHidden?: boolean;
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
      {titleHidden ? (
        <h2 className="sr-only" id={titleId}>
          {title}
        </h2>
      ) : (
        <RowHeader
          subtitle={subtitle}
          subtitleGlyph={subtitleGlyph}
          title={title}
          titleId={titleId}
        />
      )}
      <div className={titleHidden ? BODY_HEADLESS : BODY}>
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
