'use client';

import type {
  ComingUpItem,
  HeldLaterItem,
  WaitingForItem,
} from '@tvseri.es/schemas';
import { todayUtc } from '@tvseri.es/utils';
import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';

import FlashRing from '@/components/motion/FlashRing';
import Ticket from '@/components/ticket/Ticket';
import { monthsBetween, ticketText } from '@/components/ticket/ticketText';
import { useSeriesViews } from '@/lib/marking/hooks';
import { knownBinge } from '@/lib/series/airingBingeClient';
import { waitingIn } from '@/lib/series/binge';
import { subscribeCachedJson } from '@/lib/series/useCachedJson';

import CappedRows from '../../blocks/CappedRows';
import { LANE_CAPS } from '../../blocks/laneCaps';
import LaterRow from './LaterRow';
import { laterRows } from './later';
import { liveComingUp, type TabWait } from './tickets';

const keyOf = (item: ComingUpItem) =>
  `${item.seriesId}-${item.season}-${item.episode}`;

/** The binge days this tab has read for these shows, as one stable string */
const knownBingesOf = (items: ReadonlyArray<Readonly<{ seriesId: number }>>) =>
  items.map((item) => knownBinge(item.seriesId)?.date ?? '').join(',');

/** A row that arrived here (B): one flash round it, once */
function ArrivedFlash() {
  const [done, setDone] = useState(false);
  const end = useCallback(() => setDone(true), []);
  return done ? null : (
    <FlashRing className="motion-reduce:hidden" onDone={end} />
  );
}

/** Between the tickets and the Later rows: a separator, not a row */
function LaterDivider() {
  return (
    <div
      aria-label="Later"
      className="flex h-5 items-center gap-2.5 px-0.5"
      role="separator"
    >
      <span
        aria-hidden="true"
        className="shrink-0 text-overline uppercase text-white/60"
      >
        Later
      </span>
      <i className="h-px flex-1 bg-white/10" />
    </div>
  );
}

/**
 * Coming up near to far: the tickets of the next 30 days, then, past a
 * quiet Later divider, the finished shows coming back after them and the
 * seasons waited for whose binge day is past them or not dated, all under
 * one cap with one "Show all N". The four rows go to the nearest dates, so
 * Later shows when the tickets leave room. As this tab has them: B on a
 * tile here swaps a show's weekly ticket for its binge day's (it folds
 * out, the binge ticket or Later row folds in and flashes once) or B again
 * takes it away; Undo plays it backwards.
 */
export default function ComingUpRows({
  finished,
  held,
  items,
  now,
}: Readonly<{
  /** The finished shows coming back past the 30 days (the dated ones are rows) */
  finished: ReadonlyArray<WaitingForItem>;
  held: ReadonlyArray<HeldLaterItem>;
  items: ReadonlyArray<ComingUpItem>;
  now: number;
}>) {
  const shows = useMemo(() => [...items, ...held], [items, held]);
  const views = useSeriesViews(shows);
  const known = useSyncExternalStore(
    subscribeCachedJson,
    () => knownBingesOf(shows),
    () => '',
  );
  // `known` changes when a binge day lands: the waits read it below
  // biome-ignore lint/correctness/useExhaustiveDependencies: see above
  const live = useMemo(() => {
    const views_ = new Map(
      shows.map((item, index) => [item.seriesId, views[index]]),
    );
    const waitOf = (seriesId: number): TabWait | null => {
      const binge = knownBinge(seriesId);
      const view = views_.get(seriesId);
      return binge === undefined || !view
        ? null
        : { binge, held: waitingIn(binge, view.prefs?.waitSeason) };
    };
    return liveComingUp(items, held, todayUtc(now), waitOf);
  }, [held, items, known, now, shows, views]);
  // the rows the server drew (tickets, and Later rows keyed as `laterRows`
  // keys them): only a row this tab brought in flashes
  const served = useMemo(
    () =>
      new Set([
        ...items.map(keyOf),
        ...laterRows(finished, held, now).map((row) => row.key),
      ]),
    [finished, held, items, now],
  );
  const later = useMemo(
    () => laterRows(finished, live.held, now),
    [finished, live.held, now],
  );
  const tickets = live.tickets.map((item) => {
    const back = item.finishedAt
      ? monthsBetween(item.finishedAt, item.date)
      : null;
    const text = ticketText(item, { backAfterMonths: back });
    const key = keyOf(item);
    return (
      <div className="relative rounded-12" key={key}>
        <Ticket item={item} now={now} text={text} />
        {served.has(key) ? null : <ArrivedFlash />}
      </div>
    );
  });
  const laters = later.map((row, index) => (
    // the divider rides with the first Later row, so it goes behind the
    // cap and folds with it, and Show all counts rows, not the divider
    <div className="flex flex-col gap-3" key={row.key}>
      {index === 0 && tickets.length > 0 ? <LaterDivider /> : null}
      <div className="relative rounded-12">
        <LaterRow row={row} />
        {served.has(row.key) ? null : <ArrivedFlash />}
      </div>
    </div>
  ));
  return (
    <>
      <h3 className="sr-only">Next 30 days, then later</h3>
      <CappedRows
        cap={LANE_CAPS.comingUp}
        gap="3"
        rows={[...tickets, ...laters]}
      />
    </>
  );
}
