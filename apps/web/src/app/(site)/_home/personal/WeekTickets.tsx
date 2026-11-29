'use client';

import { AnimatePresence } from 'motion/react';
import {
  type ReactElement,
  startTransition,
  useCallback,
  useState,
} from 'react';

import FoldPresence from '@/components/motion/FoldPresence';
import useMaxFeatures from '@/components/motion/useMaxFeatures';
import ExpandButton from '@/components/ui/fold/ExpandButton';
import { FOLD_PILL_SMALL } from '@/components/ui/fold/foldPill';
import { PHONE } from '@/lib/media/breakpoints';
import useMediaQuery from '@/lib/media/useMediaQuery';

import {
  PHONE_SHOWN,
  WEEK_FOLD,
  WEEK_ITEM,
  WEEK_ITEM_FOLDED,
  WEEK_RAIL,
} from './thisWeekLayout';

/**
 * This week's tickets: the desktop rail, and on a phone the first three
 * with "N more this week" (the small fold pill) for the rest, which fold
 * open and shut as History's years and the profile's lanes do (one
 * `FoldPresence` per ticket, its space inside it). The server and
 * hydration draw every ticket (the rail's), a phone's CSS keeping the rest
 * folded until the script knows the width. The tickets come rendered from
 * the server; only the fold is client state.
 */
export default function WeekTickets({
  railId,
  tickets,
}: Readonly<{ railId: string; tickets: ReadonlyArray<ReactElement> }>) {
  const phone = useMediaQuery(PHONE);
  const [open, setOpen] = useState(false);
  // only the pill's press folds; anything else (a turn to landscape) is at once
  const [asked, setAsked] = useState(false);
  // without its renderer (the lazy Motion features) a ticket opened shut
  // would stay shut: then it just appears
  const live = useMaxFeatures() !== null;
  const folds = asked && live;
  const toggle = useCallback(() => {
    setAsked(true);
    startTransition(() => setOpen((value) => !value));
  }, []);
  const rest = tickets.length - PHONE_SHOWN;
  const label = `${rest} more this week`;
  const shown = phone && !open ? tickets.slice(0, PHONE_SHOWN) : tickets;
  return (
    <>
      <ul className={WEEK_RAIL} id={railId} role="list">
        <AnimatePresence custom={folds} initial={false}>
          {shown.map((ticket, index) => {
            const folded = !open && index >= PHONE_SHOWN;
            return (
              <FoldPresence
                appear={folds}
                as="li"
                className={folded ? WEEK_ITEM_FOLDED : WEEK_ITEM}
                key={ticket.key}
                spacing
                whenAsked
              >
                {ticket}
              </FoldPresence>
            );
          })}
        </AnimatePresence>
      </ul>
      {rest > 0 ? (
        <div className={WEEK_FOLD}>
          <ExpandButton
            aria-controls={railId}
            label={label}
            layout={FOLD_PILL_SMALL}
            onClick={toggle}
            open={open}
          />
        </div>
      ) : null}
    </>
  );
}
