'use client';

import { type RefObject, useCallback, useRef, useState } from 'react';

import type { WeekDay } from '@/lib/connections/scrobbleWeek';
import type { AppBrand } from '@/lib/connections/services';
import { changeBlock } from './changeBlock';
import type { DayPick } from './LiveZone';
import { useOutOfView } from './WalletContext';

type Shown = Readonly<{ day: WeekDay | null; pressed: boolean }>;

/** What every opening starts with */
const LATEST: Shown = { day: null, pressed: false };

/**
 * The day pressed in an opened pass's week: its Earlier shows that day;
 * pressed again, the latest. It goes once the pass is out of view, so every
 * opening starts with the latest and drawing it costs the press nothing.
 */
export default function useDayPick(id: AppBrand): Readonly<{
  /** Earlier's block, whose height it changes */
  block: RefObject<HTMLElement | null>;
  day: WeekDay | null;
  pick: DayPick;
  /** A press brought what it shows, not the page opening */
  pressed: boolean;
}> {
  const block = useRef<HTMLElement>(null);
  const [{ day, pressed }, setShown] = useState<Shown>(LATEST);
  const reset = useCallback(() => setShown(LATEST), []);
  useOutOfView(id, reset);
  const onPick = (picked: WeekDay) =>
    changeBlock(block.current, () =>
      setShown({ day: day?.key === picked.key ? null : picked, pressed: true }),
    );
  return { block, day, pick: { day: day?.key ?? null, onPick }, pressed };
}
