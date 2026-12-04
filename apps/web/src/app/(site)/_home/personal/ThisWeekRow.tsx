import type { ComingUpItem } from '@tvseri.es/schemas';

import Ticket from '@/components/ticket/Ticket';
import { ticketText } from '@/components/ticket/ticketText';
import { calendarGlyph } from '@/components/ui/icon/glyphs';
import RowArrows from '@/components/ui/row/RowArrows';
import RowFrame from '@/components/ui/row/RowFrame';
import RowHeader from '@/components/ui/row/RowHeader';
import RowLink from '@/components/ui/row/RowLink';
import RowScrollRestore from '@/components/ui/row/RowScrollRestore';
import profilePath from '@/lib/routing/profilePath';
import { HOME_SUBTITLE, HOME_TITLE } from '../homeCopy';
import HomeHint from './HomeHint';
import {
  THIS_WEEK_ID,
  THIS_WEEK_LINK,
  THIS_WEEK_TITLE_ID,
} from './thisWeekLayout';
import WeekTickets from './WeekTickets';

const RAIL_ID = `${THIS_WEEK_ID}-rail`;

/**
 * "This week for you", under Continue watching: the viewer's own airings
 * of the next seven days as the profile's Coming up tickets (the same
 * component: countdown stub, poster, code and kind, the date, where), today
 * first, and the row link "Calendar" to the rest (on phones too: Home's
 * only way to it). A server component; only the arrows
 * and a phone's fold are islands.
 */
export default function ThisWeekRow({
  items,
  now,
  username,
}: Readonly<{
  items: ReadonlyArray<ComingUpItem>;
  now: number;
  username: string;
}>) {
  const calendar = (
    <RowLink href={profilePath(username, 'calendar')} label={THIS_WEEK_LINK} />
  );
  const tickets = items.map((item) => {
    const key = `${item.seriesId}-${item.season}-${item.episode}`;
    const text = ticketText(item);
    return <Ticket item={item} key={key} now={now} text={text} />;
  });
  return (
    <RowFrame
      inset="page"
      look="home"
      name={THIS_WEEK_ID}
      tiles="backdrop"
      titleId={THIS_WEEK_TITLE_ID}
    >
      <RowHeader
        actions={calendar}
        subtitle={HOME_SUBTITLE['this-week']}
        subtitleGlyph={calendarGlyph}
        title={HOME_TITLE['this-week']}
        titleId={THIS_WEEK_TITLE_ID}
      >
        {/* three 400px tickets already pass the 1216 column; two fit */}
        <RowArrows
          railId={RAIL_ID}
          reserve={items.length > 2}
          title={HOME_TITLE['this-week']}
        />
      </RowHeader>
      <WeekTickets railId={RAIL_ID} tickets={tickets} />
      <HomeHint weekCount={items.length} />
      <RowScrollRestore railId={RAIL_ID} restoreKey={THIS_WEEK_ID} />
    </RowFrame>
  );
}
