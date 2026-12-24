import { Ghost, TextLine } from '@/components/ui/ghost/ghosts';
import MetaRow from '@/components/ui/meta/MetaRow';

import {
  TICKET_BODY,
  TICKET_GRID,
  TICKET_TEXT,
  ticketDateLine,
} from './Ticket';
import { TICKET_STUB } from './TicketStub';

/**
 * The watchlist tag's ghost: its bookmark and word (75px), the bookmark alone
 * where the real tag drops its word (`TAG_WORD_FITS`). On the bar, not its
 * line: the bar doesn't shrink, so a narrow line left it sticking out.
 */
const WATCHLIST_GHOST_WIDTH = 'w-[75px] @max-[180px]:w-3.5';
const DATE_LINE = ticketDateLine(false);
const DATE_LINE_TAGGED = ticketDateLine(true);

/**
 * `onWatchlist`: its date line carries the tag's ghost at its end, as the real
 * tag sits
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
            {/* a date with its icon ("Thu Nov 19") */}
            <TextLine className="text-meta" width="w-21" />
            {onWatchlist ? (
              <TextLine className="text-meta" width={WATCHLIST_GHOST_WIDTH} />
            ) : null}
          </MetaRow>
        </span>
      </span>
    </div>
  );
}
