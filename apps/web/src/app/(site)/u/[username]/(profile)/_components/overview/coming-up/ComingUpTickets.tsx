'use client';

import type { ComingUpItem } from '@tvseri.es/schemas';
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
import { liveComingUp, type TabWait } from './tickets';

const keyOf = (item: ComingUpItem) =>
  `${item.seriesId}-${item.season}-${item.episode}`;

/** The binge days this tab has read for these shows, as one stable string */
const knownBingesOf = (items: ReadonlyArray<ComingUpItem>) =>
  items.map((item) => knownBinge(item.seriesId)?.date ?? '').join(',');

/** A ticket that arrived here (B): one flash round it, once */
function ArrivedFlash() {
  const [done, setDone] = useState(false);
  const end = useCallback(() => setDone(true), []);
  return done ? null : (
    <FlashRing className="motion-reduce:hidden" onDone={end} />
  );
}

/**
 * Coming up's tickets as this tab has them: the server's, until B on a
 * tile here swaps a show's weekly ticket for its binge day's (it folds out,
 * the binge ticket folds in and flashes once) or B again takes it away;
 * Undo plays it backwards. The four nearest, as the server draws them.
 */
export default function ComingUpTickets({
  items,
  now,
}: Readonly<{ items: ReadonlyArray<ComingUpItem>; now: number }>) {
  const views = useSeriesViews(items);
  const known = useSyncExternalStore(
    subscribeCachedJson,
    () => knownBingesOf(items),
    () => '',
  );
  // `known` changes when a binge day lands: the waits read it below
  // biome-ignore lint/correctness/useExhaustiveDependencies: see above
  const live = useMemo(() => {
    const views_ = new Map(
      items.map((item, index) => [item.seriesId, views[index]]),
    );
    const waitOf = (seriesId: number): TabWait | null => {
      const binge = knownBinge(seriesId);
      const view = views_.get(seriesId);
      return binge === undefined || !view
        ? null
        : { binge, held: waitingIn(binge, view.prefs?.waitSeason) };
    };
    return liveComingUp(items, todayUtc(now), waitOf);
  }, [items, known, now, views]);
  const served = useMemo(() => new Set(items.map(keyOf)), [items]);
  const rows = live.slice(0, LANE_CAPS.comingUp).map((item) => {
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
  return <CappedRows cap={LANE_CAPS.comingUp} gap="3" rows={rows} />;
}
