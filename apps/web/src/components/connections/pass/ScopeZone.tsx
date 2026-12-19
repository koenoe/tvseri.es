'use client';

import type { AppConnectionCard } from '@tvseri.es/schemas';
import { useCallback } from 'react';

import FlashRing from '@/components/motion/FlashRing';
import { Segmented, SegmentedItem } from '@/components/ui/button/Segmented';
import cn from '@/lib/cn';
import {
  defaultSince,
  type SyncScopeChoice,
  sinceChoices,
  sinceLine,
} from '@/lib/connections/syncScope';
import { useLoadedNow } from '@/lib/format/useLoadedNow';
import { SEGMENT_CLASS, SEGMENTED_CLASS } from '../layout';
import SyncNow from '../SyncNow';
import { SINCE_ROOM } from './SinceText';

type Scope = NonNullable<AppConnectionCard['scope']>;

const CHIP =
  'h-9 cursor-pointer rounded-full bg-black/26 px-2 text-body-sm font-medium whitespace-nowrap text-white/85 transition-[background-color,color,scale] duration-140 ease-out active:scale-96 aria-pressed:bg-white aria-pressed:text-ink @min-[500px]/pass:px-4';

/** Its two sides as wide as each other, so it doesn't move under a finger */
const SWITCH = cn(SEGMENTED_CLASS, 'grid w-48 grid-cols-2');
const SEGMENT = cn(SEGMENT_CLASS, 'justify-center text-center');

/** A quick day; its day is the viewer's, so it waits for the browser's clock */
function DayChip({
  day,
  label,
  onPick,
  pressed,
}: Readonly<{
  day: number | null;
  label: string;
  onPick: (day: number) => void;
  pressed: boolean;
}>) {
  const pick = useCallback(() => {
    if (day !== null) {
      onPick(day);
    }
  }, [day, onPick]);
  const unknown = day === null;
  return (
    <button
      aria-pressed={pressed}
      className={CHIP}
      disabled={unknown}
      onClick={pick}
      type="button"
    >
      {label}
    </button>
  );
}

/**
 * How far back (`passes-spec` §1.1, scope): Since a quick day or
 * Everything, the line saying what that reads, then the pass's own white
 * Sync now. Two columns of days; one row of four on a pass 500 wide. The
 * days come from the viewer's clock, so the server draws their room.
 */
export default function ScopeZone({
  choice,
  everything,
  fresh,
  onChoice,
  scope,
  syncing,
}: Readonly<{
  /** Null: the first choice there is. The pass's, as its face is drawn twice beside the list */
  choice: SyncScopeChoice | null;
  /** The service's own Everything line, where it says one */
  everything: string | undefined;
  /** It just appeared: Sync now's ring plays once */
  fresh: boolean;
  onChoice: (choice: SyncScopeChoice | null) => void;
  scope: Scope;
  syncing: boolean;
}>) {
  const now = useLoadedNow();
  const { resumeFrom, total, words } = scope;
  const days = now === null ? null : sinceChoices(now, resumeFrom);
  const since =
    choice?.kind === 'since'
      ? choice.since
      : now === null
        ? null
        : defaultSince(now, resumeFrom);
  const all = choice?.kind === 'everything';
  const shown: SyncScopeChoice | null = all
    ? { kind: 'everything' }
    : since === null
      ? null
      : { kind: 'since', since };
  const line =
    shown === null
      ? SINCE_ROOM
      : sinceLine(shown, resumeFrom, total, everything);
  const pickSince = useCallback(() => {
    onChoice(since === null ? null : { kind: 'since', since });
  }, [onChoice, since]);
  const pickAll = useCallback(
    () => onChoice({ kind: 'everything' }),
    [onChoice],
  );
  const pickDay = useCallback(
    (day: number) => onChoice({ kind: 'since', since: day }),
    [onChoice],
  );
  const chosen = useCallback(
    (): SyncScopeChoice =>
      // The day on the screen, also on a page left open past midnight
      shown ?? { kind: 'since', since: defaultSince(Date.now(), resumeFrom) },
    [resumeFrom, shown],
  );
  const chips = cn(
    'mt-3 grid grid-cols-2 gap-2 transition-opacity duration-180 @max-[280px]/pass:grid-cols-1 @min-[500px]/pass:grid-cols-[repeat(4,max-content)]',
    all && 'pointer-events-none opacity-35',
  );
  return (
    <div className="flex flex-col">
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
        <h4 className="text-body-sm font-semibold whitespace-nowrap">
          {words.title}
        </h4>
        <Segmented className={SWITCH} label={words.title}>
          <SegmentedItem className={SEGMENT} onClick={pickSince} pressed={!all}>
            {words.since}
          </SegmentedItem>
          <SegmentedItem className={SEGMENT} onClick={pickAll} pressed={all}>
            {words.everything}
          </SegmentedItem>
        </Segmented>
      </div>
      <p className="mt-2 text-meta text-white/85 tabular-nums">{line}</p>
      <div className={chips} inert={all}>
        {scope.choices.map(({ id, label }, index) => {
          const day = days?.[index]?.day ?? null;
          const pressed = !all && days?.[index]?.day === since;
          return (
            <DayChip
              day={day}
              key={id}
              label={label}
              onPick={pickDay}
              pressed={pressed}
            />
          );
        })}
      </div>
      <span className="relative mt-5 inline-flex self-start rounded-full">
        <SyncNow scope={chosen} syncing={syncing} variant="primary" />
        {fresh ? (
          <FlashRing className="motion-reduce:hidden" delay={0.24} />
        ) : null}
      </span>
    </div>
  );
}
