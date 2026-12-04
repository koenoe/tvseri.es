import TicketGhost from '@/components/ticket/TicketGhost';
import { calendarGlyph } from '@/components/ui/icon/glyphs';
import profilePath from '@/lib/routing/profilePath';
import { loadOverview, loadWaitingFor } from '../../_data/overview';
import type { Profile } from '../../_data/profile';
import EmptyState from '../blocks/EmptyState';
import HeadLink from '../blocks/HeadLink';
import Lane from '../blocks/Lane';
import LaneGhost, { LinkGhost, ShowAllGhost } from '../blocks/LaneGhost';
import { LANE_CAPS } from '../blocks/laneCaps';
import ComingUpRows from './coming-up/ComingUpRows';
import { nothingAhead } from './coming-up/tickets';

/**
 * Coming up: the four nearest of its rows, near to far, and "Calendar ›" to
 * the rest. The tickets of the next 30 days come first (premieres pink,
 * finales cyan, how it airs and where), then Later: the finished shows
 * that return after them and the seasons waited for whose binge day is
 * past them or not dated; "Show all N" opens the lot. The renewed shows
 * with no date live on the calendar. Nothing ahead at all: one calm line
 * and no link (the calendar would be empty too). Owner only.
 */
export default async function ComingUp({
  profile,
}: Readonly<{ profile: Profile }>) {
  const [overview, waiting] = await Promise.all([
    loadOverview(profile),
    loadWaitingFor(profile),
  ]);
  const now = Date.now();
  const held = overview.heldLater ?? [];
  const tickets = overview.comingUp;
  // only the dated returns are rows: the client gets no more than it draws
  const back = waiting.items.filter((item) => item.state === 'dated');
  const rows = tickets.length + held.length + back.length;
  const nothing = nothingAhead(overview, waiting, held);
  const href = profilePath(profile.user.username, 'calendar');
  const link = nothing ? undefined : <HeadLink href={href}>Calendar</HeadLink>;
  return (
    <Lane
      dot="pink"
      hollow={rows === 0}
      id="v3-cu"
      link={link}
      title="Coming up"
    >
      {rows > 0 ? (
        <ComingUpRows finished={back} held={held} items={tickets} now={now} />
      ) : (
        <EmptyState
          glyph={calendarGlyph}
          sub={
            nothing
              ? 'When a series you follow gets a date, it counts down here.'
              : 'Later dates and renewed series are on your calendar.'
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

/**
 * Coming up's placeholder: a busy month, as every lane's is (four tickets
 * and Show all), and the Calendar link
 */
export function ComingUpSkeleton() {
  const link = <LinkGhost width="w-20" />;
  return (
    <LaneGhost count={false} link={link} title="Coming up">
      <div className="flex flex-col gap-3">{TICKET_GHOSTS}</div>
      <ShowAllGhost />
    </LaneGhost>
  );
}
