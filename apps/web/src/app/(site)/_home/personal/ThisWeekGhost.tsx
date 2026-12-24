import TicketGhost from '@/components/ticket/TicketGhost';
import { Ghost } from '@/components/ui/ghost/ghosts';
import { calendarGlyph } from '@/components/ui/icon/glyphs';
import RowArrows from '@/components/ui/row/RowArrows';
import RowFrame from '@/components/ui/row/RowFrame';
import RowHeader from '@/components/ui/row/RowHeader';
import { RowLinkGhost } from '@/components/ui/row/RowLink';
import cn from '@/lib/cn';
import { HOME_SUBTITLE, HOME_TITLE } from '@/lib/home/homeCopy';

import {
  PHONE_SHOWN,
  THIS_WEEK_ID,
  THIS_WEEK_LINK,
  THIS_WEEK_TITLE_ID,
  WEEK_FOLD,
  WEEK_ITEM,
  WEEK_ITEM_FOLDED,
  WEEK_RAIL,
} from './thisWeekLayout';

/** The desktop rail's four tickets (three and a peek); a phone's first three */
const GHOSTS = [0, 1, 2, 3].map((index) => {
  const className = index >= PHONE_SHOWN ? WEEK_ITEM_FOLDED : WEEK_ITEM;
  return (
    <li className={className} key={index}>
      <TicketGhost onWatchlist={false} />
    </li>
  );
});

const RAIL = cn(WEEK_RAIL, 'overflow-hidden');

/**
 * The fold pill only past `PHONE_SHOWN`: none for a week of three last time
 * (`data-home-week`, `htmlHints.ts`; quoted, as an attribute value can't start
 * with a digit unquoted)
 */
const FOLD = cn(WEEK_FOLD, "[html[data-home-week='3']_&]:hidden");

const CALENDAR = <RowLinkGhost label={THIS_WEEK_LINK} />;

/**
 * The arrows' held place, as the row keeps it before its rail is measured
 * (`reserve`, for four tickets and more), so the Calendar pill stands where
 * the link will. The rail id names no element: the pair stays held, unseen
 * and inert. A week of three holds none, as the row doesn't.
 */
const ARROWS_HELD = "contents [html[data-home-week='3']_&]:hidden";
const ARROWS = (
  <span className={ARROWS_HELD}>
    <RowArrows
      railId={`${THIS_WEEK_ID}-ghost-rail`}
      reserve
      title={HOME_TITLE['this-week']}
    />
  </span>
);

/**
 * On a phone three tickets, and the fold pill's place past three, so the
 * tickets land where their ghosts were.
 */
export default function ThisWeekGhost() {
  return (
    <RowFrame
      aria-busy
      inset="page"
      look="home"
      name={THIS_WEEK_ID}
      tiles="backdrop"
      titleId={THIS_WEEK_TITLE_ID}
    >
      <RowHeader
        actions={CALENDAR}
        subtitle={HOME_SUBTITLE['this-week']}
        subtitleGlyph={calendarGlyph}
        title={HOME_TITLE['this-week']}
        titleId={THIS_WEEK_TITLE_ID}
      >
        {ARROWS}
      </RowHeader>
      <ul aria-hidden className={RAIL}>
        {GHOSTS}
      </ul>
      <div aria-hidden className={FOLD}>
        <Ghost className="h-8 w-36 rounded-full" />
      </div>
    </RowFrame>
  );
}
