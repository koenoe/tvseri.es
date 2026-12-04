import TicketGhost from '@/components/ticket/TicketGhost';
import { Ghost } from '@/components/ui/ghost/ghosts';
import { calendarGlyph } from '@/components/ui/icon/glyphs';
import RowArrows from '@/components/ui/row/RowArrows';
import RowFrame from '@/components/ui/row/RowFrame';
import RowHeader from '@/components/ui/row/RowHeader';
import { RowLinkGhost } from '@/components/ui/row/RowLink';
import cn from '@/lib/cn';
import { HOME_SUBTITLE, HOME_TITLE } from '../homeCopy';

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

/**
 * A phone draws as many tickets as the week drew last here
 * (`data-home-week`, `htmlHints.ts`): the second goes for one, the third
 * for one or two. Without a hint, or with four and more, three. The values
 * are quoted: an attribute value can't start with a digit unquoted.
 */
const PHONE_SHOWN_BY_HINT = [
  '',
  "max-md:[html[data-home-week='1']_&]:hidden",
  "max-md:[html[data-home-week='1']_&]:hidden max-md:[html[data-home-week='2']_&]:hidden",
];

/** The desktop rail's four tickets (three and a peek); a phone's first three */
const GHOSTS = [0, 1, 2, 3].map((index) => {
  const className =
    index >= PHONE_SHOWN
      ? WEEK_ITEM_FOLDED
      : cn(WEEK_ITEM, PHONE_SHOWN_BY_HINT[index]);
  return (
    <li className={className} key={index}>
      <TicketGhost onWatchlist={false} />
    </li>
  );
});

const RAIL = cn(WEEK_RAIL, 'overflow-hidden');

/** The fold pill only past `PHONE_SHOWN`: none for a week of three or fewer */
const FOLD = cn(
  WEEK_FOLD,
  "[html[data-home-week='1']_&]:hidden [html[data-home-week='2']_&]:hidden [html[data-home-week='3']_&]:hidden",
);

const CALENDAR = <RowLinkGhost label={THIS_WEEK_LINK} />;

/**
 * The arrows' held place, as the row keeps it before its rail is measured
 * (`reserve`, for three tickets and more), so the Calendar pill stands
 * where the link will. The rail id names no element: the pair stays held,
 * unseen and inert. A week of one or two holds none, as the row doesn't.
 */
const ARROWS_HELD =
  "contents [html[data-home-week='1']_&]:hidden [html[data-home-week='2']_&]:hidden";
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
 * This week for you while it loads: the row's own header (with the
 * Calendar link's pill) and rail with the Coming up ticket's ghost, and on
 * a phone as many tickets as last time and the fold pill's place past
 * three, so the tickets land where their ghosts were.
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
