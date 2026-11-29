import { Ghost, TextLine } from '@/components/ui/ghost/ghosts';
import MetaRow from '@/components/ui/meta/MetaRow';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';

import {
  TICKET_BODY,
  TICKET_GRID,
  TICKET_STUB,
  TICKET_TEXT,
  ticketDateLine,
  WATCHLIST_LABEL,
  WATCHLIST_TAG,
} from './Ticket';

/** The watchlist tag as a ghost: its box, its words hidden */
const WATCHLIST_TAG_GHOST = cn(WATCHLIST_TAG, GHOST_FILL, 'text-transparent');
const DATE_LINE = ticketDateLine(false);
const DATE_LINE_TAGGED = ticketDateLine(true);

/**
 * A ticket's ghost. `onWatchlist`: its date line carries the tag's ghost,
 * which wraps where the real tag does (its own line on a phone)
 */
export default function TicketGhost({
  onWatchlist,
}: Readonly<{ onWatchlist: boolean }>) {
  const dateLine = onWatchlist ? DATE_LINE_TAGGED : DATE_LINE;
  return (
    <div className={TICKET_GRID}>
      <span className={TICKET_STUB}>
        <TextLine className="text-title-3" width="w-5" />
        <TextLine className="text-overline" width="w-8" />
      </span>
      <span className={TICKET_BODY}>
        <Ghost className="h-[84px] w-14 shrink-0 rounded-[5px]" />
        <span className={TICKET_TEXT}>
          <TextLine className="text-body-sm" width="w-32" />
          <MetaRow fit="drop">
            <TextLine className="text-caption" width="w-36" />
          </MetaRow>
          <MetaRow className={dateLine}>
            {/* a date with its icon ("Thu Nov 19"): with the tag it fits a 416px lane's line */}
            <TextLine className="text-meta" width="w-21" />
            {onWatchlist ? (
              <span className={WATCHLIST_TAG_GHOST}>
                <span className="size-3 shrink-0" />
                {WATCHLIST_LABEL}
              </span>
            ) : null}
          </MetaRow>
        </span>
      </span>
    </div>
  );
}
