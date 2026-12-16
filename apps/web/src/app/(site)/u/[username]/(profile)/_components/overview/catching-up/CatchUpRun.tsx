'use client';

import Link from 'next/link';
import { type MouseEvent, useCallback, useState } from 'react';
import cn from '@/lib/cn';
import { codeRange } from '@/lib/marking/copy';
import { nextKey, pressMark } from '@/lib/marking/pressGate';
import useIntentSeed from '@/lib/marking/useIntentSeed';
import useMarking from '@/lib/marking/useMarking';
import { type RunChip, type RunPlan, refsUpTo } from '@/lib/profile/runway';
import { CHIP, RUN_CLASS, RUN_LINE_CLASS } from './runLayout';

type Props = Readonly<{
  /** The show page, for "+N" and the next season's chip */
  href: string;
  /** "S05E05 The Last Supper, Part 1" */
  nextUp: string;
  plan: RunPlan;
  runway: Readonly<{
    chip: string;
    chipTitle: string;
    hint: string;
    out: boolean;
  }> | null;
  seriesId: number;
}>;

/**
 * Which run widths show a chip (`runPlan`'s tiers: small below 226px, a 390
 * phone's narrow from 226, the lane's wide from 284), as container queries
 * on the run. Keyed by the first and last tier, small 0 to wide 2.
 */
const TIER_CLASS: Readonly<Record<string, string | undefined>> = {
  '00': '@min-[226px]/run:hidden',
  '01': '@min-[284px]/run:hidden',
  '02': undefined,
  '11': 'hidden @min-[226px]/run:inline-flex @min-[284px]/run:hidden',
  '12': 'hidden @min-[226px]/run:inline-flex',
  '22': 'hidden @min-[284px]/run:inline-flex',
};

/** "+N" per tier: one chip for each run of tiers with the same count */
function moreTiers(counts: ReadonlyArray<number>) {
  const tiers: Array<Readonly<{ count: number; className?: string }>> = [];
  let first = 0;
  counts.forEach((count, tier) => {
    if (counts[tier + 1] === count) {
      return;
    }
    if (count > 0) {
      tiers.push({ className: TIER_CLASS[`${first}${tier}`], count });
    }
    first = tier + 1;
  });
  return tiers;
}

/**
 * One row that never wraps: the current season's next few (`runPlan` of the
 * live item, so marked episodes are never chips), "+N" to the rest of the
 * season on the show page, then the tick and one season chip. A click marks the
 * waiting chips up to it (Just now), never anything else.
 */
export default function CatchUpRun({
  href,
  nextUp,
  plan,
  runway,
  seriesId,
}: Props) {
  const [hint, setHint] = useState<string | null>(null);
  const marking = useMarking();
  const { intent, pending, run } = useIntentSeed(seriesId);
  const groupClass = cn(
    'group/eq flex min-w-0 gap-1.5 transition-opacity',
    pending && 'pointer-events-none opacity-50',
  );
  const { chips, more, narrow, next, small } = plan;
  const chipClass = (index: number) =>
    index < small ? undefined : TIER_CLASS[index < narrow ? '12' : '22'];
  const mores = moreTiers([more.small, more.narrow, more.wide]);

  // marked chips leave and the next slides into the spot: one press, one
  // mark. The tapped chip's hint goes with it (no pointerleave follows).
  const markUpTo = (chip: RunChip, event: MouseEvent<HTMLButtonElement>) => {
    const refs = refsUpTo(chips, chip);
    setHint(null);
    pressMark(nextKey(seriesId), event, () =>
      run(() =>
        marking.markEpisodes(seriesId, refs, { kind: 'now' }, codeRange(refs)),
      ),
    );
  };
  const seasonHref = `${href}?season=${more.season}`;
  const clearHint = () => setHint(null);
  const nextHint = () => setHint(next?.hint ?? null);
  const runwayHint = () => setHint(runway?.hint ?? null);
  const nextChipClass = cn(
    CHIP,
    'bg-[rgb(0_255_255/0.1)] text-cyan transition-colors hover:bg-[rgb(0_255_255/0.18)]',
  );
  const runwayChipClass = cn(
    CHIP,
    'cursor-default',
    runway?.out
      ? 'bg-[rgb(0_255_255/0.1)] text-cyan'
      : 'bg-[rgb(255_0_128/0.18)] text-pink-light',
  );

  return (
    <div
      className={RUN_CLASS}
      onFocus={intent}
      onPointerEnter={intent}
      onTouchStart={intent}
    >
      <div className={RUN_LINE_CLASS}>
        <div
          aria-busy={pending}
          aria-label="Mark episodes as watched up to"
          className={groupClass}
          role="group"
        >
          {chips.map((chip, index) => {
            const placeClass = chipClass(index);
            const first = index === 0;
            return (
              // keyed by spot: the chip that slides in keeps the pressed
              // one's focus
              <Chip
                chip={chip}
                className={placeClass}
                first={first}
                key={index}
                onHint={setHint}
                onMark={markUpTo}
              />
            );
          })}
        </div>
        {mores.map(({ className, count }) => (
          <MoreChip
            className={className}
            count={count}
            href={seasonHref}
            key={count}
            season={more.season}
          />
        ))}
        {next || runway ? (
          <span
            aria-hidden="true"
            className="h-4 w-0.5 shrink-0 rounded-[1px] bg-white/70"
          />
        ) : null}
        {next ? (
          <Link
            aria-label={next.chipTitle}
            className={nextChipClass}
            href={`${href}?season=${next.season}`}
            onPointerEnter={nextHint}
            onPointerLeave={clearHint}
            title={next.chipTitle}
          >
            {next.chip}
          </Link>
        ) : runway ? (
          <span
            className={runwayChipClass}
            onPointerEnter={runwayHint}
            onPointerLeave={clearHint}
            title={runway.chipTitle}
          >
            {runway.chip}
          </span>
        ) : null}
      </div>
      <span className="min-w-0 truncate text-caption text-white/60">
        {hint ?? (
          <>
            <span>Next up:</span>{' '}
            <span className="text-white/80">{nextUp}</span>
          </>
        )}
      </span>
    </div>
  );
}

/** "+8": the rest of the season, on the show page (not a mark target) */
function MoreChip({
  className,
  count,
  href,
  season,
}: Readonly<{
  className?: string;
  count: number;
  href: string;
  season: number;
}>) {
  const label = `${count} more waiting in season ${season}`;
  // the visible "+5" starts the name, so speech input can say what it sees (WCAG 2.5.3)
  const name = `+${count}, ${label}`;
  const chipClass = cn(
    CHIP,
    'bg-white/6 text-white/80 transition-colors hover:bg-white/12 hover:text-white',
    className,
  );
  return (
    <Link aria-label={name} className={chipClass} href={href} title={label}>
      +{count}
    </Link>
  );
}

function Chip({
  chip,
  className: extra,
  first,
  onHint,
  onMark,
}: Readonly<{
  chip: RunChip;
  className?: string;
  first: boolean;
  onHint: (hint: string | null) => void;
  onMark: (chip: RunChip, event: MouseEvent<HTMLButtonElement>) => void;
}>) {
  const leave = useCallback(() => onHint(null), [onHint]);
  const show = useCallback(() => onHint(chip.hint), [chip.hint, onHint]);
  const mark = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => onMark(chip, event),
    [chip, onMark],
  );
  const className = cn(
    CHIP,
    'cursor-pointer transition-[background-color,color,scale] duration-150 active:scale-96',
    // the run up to the hovered chip lights up; chips after it stay dim
    'group-hover/eq:bg-white group-hover/eq:text-ink hoverable:[&:hover~button]:bg-white/6 hoverable:[&:hover~button]:text-white/80',
    first ? 'bg-white text-ink' : 'bg-white/6 text-white/80',
    extra,
  );
  const label = `Mark up to ${chip.code} as watched`;
  return (
    <button
      aria-label={label}
      className={className}
      onBlur={leave}
      onClick={mark}
      onFocus={show}
      onPointerEnter={show}
      onPointerLeave={leave}
      type="button"
    >
      {chip.label}
    </button>
  );
}
