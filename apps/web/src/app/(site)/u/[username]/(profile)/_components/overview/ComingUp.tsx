import Ticket from '@/components/ticket/Ticket';
import TicketGhost from '@/components/ticket/TicketGhost';
import { monthsBetween, ticketText } from '@/components/ticket/ticketText';
import { calendarGlyph } from '@/components/ui/icon/glyphs';
import profilePath from '@/lib/routing/profilePath';
import { loadOverview, loadWaitingFor } from '../../_data/overview';
import type { Profile } from '../../_data/profile';
import EmptyState from '../blocks/EmptyState';
import HeadLink from '../blocks/HeadLink';
import Lane from '../blocks/Lane';
import LaneGhost, { LinkGhost } from '../blocks/LaneGhost';
import { LANE_CAPS } from '../blocks/laneCaps';
import { nothingAhead } from './coming-up/tickets';

/**
 * Coming up: the four nearest tickets of the next 30 days (premieres pink,
 * finales cyan, how it airs and where), and "Calendar ›" to the rest: later
 * dates and the renewed shows with no date live on the calendar. Nothing
 * ahead at all: one calm line and no link (the calendar would be empty too).
 * Owner only.
 */
export default async function ComingUp({
  profile,
}: Readonly<{ profile: Profile }>) {
  const [overview, waiting] = await Promise.all([
    loadOverview(profile),
    loadWaitingFor(profile),
  ]);
  const now = Date.now();
  const tickets = overview.comingUp.slice(0, LANE_CAPS.comingUp).map((item) => {
    const back = item.finishedAt
      ? monthsBetween(item.finishedAt, item.date)
      : null;
    const text = ticketText(item, { backAfterMonths: back });
    const episodeId = `${item.seriesId}-${item.season}-${item.episode}`;
    return <Ticket item={item} key={episodeId} now={now} text={text} />;
  });
  const nothing = nothingAhead(overview, waiting);
  const href = profilePath(profile.user.username, 'calendar');
  const link = nothing ? undefined : <HeadLink href={href}>Calendar</HeadLink>;
  return (
    <Lane
      dot="pink"
      hollow={tickets.length === 0}
      id="v3-cu"
      link={link}
      title="Coming up"
    >
      {tickets.length > 0 ? (
        <div className="flex flex-col gap-3">{tickets}</div>
      ) : (
        <EmptyState
          glyph={calendarGlyph}
          sub={
            nothing
              ? 'When a show you follow gets a date, it counts down here.'
              : 'Later dates and renewed shows are on your calendar.'
          }
          title={
            nothing ? 'Nothing coming up yet' : 'Nothing in the next 30 days'
          }
        />
      )}
    </Lane>
  );
}

/**
 * Four tickets: every other one on your watchlist (on a phone its tag takes a
 * line of its own)
 */
const TICKET_GHOSTS = Array.from({ length: LANE_CAPS.comingUp }, (_, index) => {
  const onWatchlist = index % 2 === 0;
  return <TicketGhost key={index} onWatchlist={onWatchlist} />;
});

/** Coming up's placeholder: four tickets and the Calendar link */
export function ComingUpSkeleton() {
  const link = <LinkGhost width="w-20" />;
  return (
    <LaneGhost count={false} link={link} title="Coming up">
      <div className="flex flex-col gap-3">{TICKET_GHOSTS}</div>
    </LaneGhost>
  );
}
