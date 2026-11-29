import TicketGhost from '@/components/ticket/TicketGhost';
import { Ghost } from '@/components/ui/ghost/ghosts';
import { calendarGlyph } from '@/components/ui/icon/glyphs';
import RowFrame from '@/components/ui/row/RowFrame';
import RowHeader from '@/components/ui/row/RowHeader';
import cn from '@/lib/cn';

import {
  PHONE_SHOWN,
  THIS_WEEK_ID,
  THIS_WEEK_SUBTITLE,
  THIS_WEEK_TITLE,
  THIS_WEEK_TITLE_ID,
  WEEK_FOLD,
  WEEK_ITEM,
  WEEK_ITEM_FOLDED,
  WEEK_RAIL,
} from './thisWeekLayout';

/** The desktop rail's four tickets (three and a peek); a phone's first three */
const GHOSTS = [0, 1, 2, 3].map((index) => (
  <li
    className={index >= PHONE_SHOWN ? WEEK_ITEM_FOLDED : WEEK_ITEM}
    key={index}
  >
    <TicketGhost onWatchlist={false} />
  </li>
));

const RAIL = cn(WEEK_RAIL, 'overflow-hidden');

/**
 * This week for you while it loads: the row's own header and rail with the
 * Coming up ticket's ghost, and on a phone three tickets and the fold
 * pill's place, so the tickets land where their ghosts were.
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
        subtitle={THIS_WEEK_SUBTITLE}
        subtitleGlyph={calendarGlyph}
        title={THIS_WEEK_TITLE}
        titleId={THIS_WEEK_TITLE_ID}
      />
      <ul aria-hidden className={RAIL}>
        {GHOSTS}
      </ul>
      <div aria-hidden className={WEEK_FOLD}>
        <Ghost className="h-8 w-36 rounded-full" />
      </div>
    </RowFrame>
  );
}
