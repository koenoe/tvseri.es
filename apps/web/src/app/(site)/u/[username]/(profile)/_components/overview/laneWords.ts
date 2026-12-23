import type { Overview } from '@tvseri.es/schemas';

import { formatAirWeekdayDate } from '@/lib/format/airDate';
import { closestLabel } from '@/lib/profile/almostDoneCopy';
import { isDayZero } from '@/lib/profile/dayZero';
import type { OwnerLane, VisitorLane } from '@/lib/profile/lanePlacement';
import { nothingAhead } from '@/lib/profile/tickets';
import { pausedEmptyLine } from './paused/pausedCopy';

/** What an empty block says: its own line, and its placeholder's (`laneGhostRules`) */
export type LaneWords = Readonly<{ sub: string; title: string }>;

/** On day zero a block says what fills it, after that what isn't there */
const pick = (overview: Overview, dayZero: LaneWords, after: LaneWords) =>
  isDayZero(overview) ? dayZero : after;

/** `sub` as plain text: Almost done and Out now set the title in it apart */
export const OWNER_WORDS: Readonly<
  Record<OwnerLane, (overview: Overview) => LaneWords>
> = {
  'almost-done': (overview) => {
    const { closest } = overview.almostDone;
    const sub = closest
      ? `Closest is ${closest.title}, ${closestLabel(closest.toGo)}.`
      : 'Seasons with an episode or two to go.';
    return pick(
      overview,
      { sub, title: 'No finish line yet' },
      { sub, title: 'No finish line in sight' },
    );
  },
  'catching-up': (overview) =>
    pick(
      overview,
      {
        sub: 'Series where a few episodes stacked up.',
        title: 'Nothing piling up',
      },
      { sub: 'No episodes are piling up.', title: 'All caught up' },
    ),
  'coming-up': (overview) =>
    nothingAhead(
      overview,
      overview.waitingFor ?? { items: [] },
      overview.heldLater ?? [],
    )
      ? {
          sub: 'When a series you follow gets a date, it counts down here.',
          title: 'Nothing coming up yet',
        }
      : {
          sub: 'Later dates and renewed series are on your calendar.',
          title: 'Nothing in the next 30 days',
        },
  'out-now': (overview) => {
    const [next] = overview.comingUp;
    return {
      sub:
        isDayZero(overview) || !next
          ? 'New episodes of your series, the day they land.'
          : `Next: ${next.title}, ${formatAirWeekdayDate(next.date)}`,
      title: 'Nothing new out',
    };
  },
  paused: (overview) => ({
    sub: pausedEmptyLine(isDayZero(overview)),
    title: 'Nothing paused',
  }),
  'season-ledger': (overview) => ({
    sub: isDayZero(overview)
      ? 'Nothing logged yet, so nothing missing.'
      : 'Every episode of what you follow is logged.',
    title: 'No gaps',
  }),
};

export const visitorWords = (
  username: string,
): Readonly<Record<VisitorLane, LaneWords>> => ({
  'also-watching': {
    sub: `Nothing else ${username} has going.`,
    title: 'Nothing else in progress',
  },
  'where-your-tastes-split': {
    sub: 'Your genres line up so far.',
    title: 'No split yet',
  },
  'you-both-watch': {
    sub: 'Series you both have will show up here.',
    title: 'Nothing shared yet',
  },
});
