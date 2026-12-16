'use client';

import { memo, useEffect, useRef } from 'react';

import { FILL_BEFORE } from '@/components/motion/fillBefore';
import Badge from '@/components/ui/button/Badge';
import ChoiceButton from '@/components/ui/button/ChoiceButton';
import { HIT_ALL, HIT_Y } from '@/components/ui/button/hitArea';
import {
  chevronLeftGlyph,
  chevronRightGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import { episodeLabel } from '@/lib/marking/copy';
import type { SetState, SheetChip } from '@/lib/marking/history/chips';
import { codeOf, type UpToPlan } from '@/lib/marking/progress';
import type { EpisodeRef } from '@/lib/marking/types';
import { UP_TO_KINDS, type UpToKind } from '@/lib/marking/upTo';
import EpisodeChip from './EpisodeChip';
import type { ChipOverlay } from './MarkChip';

/** Above 5 seasons, show prev/next steppers flanking the single-row scrollable strip */
export const COMPACT_SEASON_LIMIT = 5;

const DOT: Readonly<Record<SetState, string>> = {
  '': 'bg-white/25',
  part: 'bg-white/60',
  w: 'bg-white',
};

/**
 * A season tab; the open one's fill is its `::before`, so it glides to the
 * season chosen along a line (`ChoiceButton`), and jumps to one the row
 * wrapped onto another line
 */
export const SEASON_TAB = cn(
  FILL_BEFORE,
  HIT_Y[6],
  'relative flex h-7.5 shrink-0 cursor-pointer select-none items-center gap-1.5 whitespace-nowrap rounded-[7px] px-3 text-body-sm font-medium text-white/60 transition-colors aria-selected:text-white aria-selected:before:bg-white/15',
);

const STEP_BTN = cn(
  HIT_ALL[6],
  'relative flex size-7.5 shrink-0 cursor-pointer select-none items-center justify-center rounded-[7px] text-white/80 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-white/80',
);

/** The tabs' row; up to `COMPACT_SEASON_LIMIT` it wraps in its own well */
export const SEASON_ROW = 'flex max-w-full items-center gap-1';
export const SEASON_ROW_FEW = 'flex-wrap self-start rounded-10 p-1';
/** Past it, one strip between the steppers, in the well */
export const SEASON_FRAME_MANY =
  'flex w-full max-w-full items-center gap-1 rounded-10 p-1';
/** A season's tab label, and its ghost's (`UpToPicker`) */
export const seasonLabel = (seasonNumber: number) => `Season ${seasonNumber}`;

export const UpToTabs = memo(function UpToTabs({
  onPick,
  seasons,
  tab,
}: Readonly<{
  seasons: ReadonlyArray<Readonly<{ seasonNumber: number; state: SetState }>>;
  tab: number;
  onPick: (seasonNumber: number) => void;
}>) {
  const listRef = useRef<HTMLDivElement>(null);
  const many = seasons.length > COMPACT_SEASON_LIMIT;

  useEffect(() => {
    const active = listRef.current?.querySelector<HTMLElement>(
      `[data-season="${tab}"]`,
    );
    active?.scrollIntoView?.({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'nearest',
    });
  }, [tab]);

  const index = Math.max(
    0,
    seasons.findIndex((season) => season.seasonNumber === tab),
  );
  const prev = index > 0 ? seasons[index - 1] : null;
  const next = index < seasons.length - 1 ? seasons[index + 1] : null;
  const goPrev = () => {
    if (prev) {
      onPick(prev.seasonNumber);
    }
  };
  const goNext = () => {
    if (next) {
      onPick(next.seasonNumber);
    }
  };

  const tabList = (
    <div
      className={cn(
        SEASON_ROW,
        many
          ? 'min-w-0 flex-1 flex-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
          : cn(SEASON_ROW_FEW, 'bg-black/25'),
      )}
      ref={listRef}
      role="tablist"
    >
      {seasons.map((season) => {
        const on = season.seasonNumber === tab;
        const dot = cn(
          'block size-1.5 shrink-0 rounded-full',
          DOT[season.state],
        );
        const pick = () => onPick(season.seasonNumber);
        return (
          <ChoiceButton
            aria-selected={on}
            className={SEASON_TAB}
            data-season={season.seasonNumber}
            key={season.seasonNumber}
            on={on}
            onClick={pick}
            role="tab"
          >
            <i aria-hidden="true" className={dot} />
            {seasonLabel(season.seasonNumber)}
          </ChoiceButton>
        );
      })}
    </div>
  );

  if (!many) {
    return tabList;
  }

  return (
    <div className={cn(SEASON_FRAME_MANY, 'bg-black/25')}>
      <button
        aria-label="Previous season"
        className={STEP_BTN}
        disabled={!prev}
        onClick={goPrev}
        type="button"
      >
        <Icon glyph={chevronLeftGlyph} size={14} />
      </button>
      {tabList}
      <button
        aria-label="Next season"
        className={STEP_BTN}
        disabled={!next}
        onClick={goNext}
        type="button"
      >
        <Icon glyph={chevronRightGlyph} size={14} />
      </button>
    </div>
  );
});

function overlayOf(
  chip: SheetChip,
  target: EpisodeRef | null,
  marks: ReadonlySet<string>,
  unmarks: ReadonlySet<string>,
): ChipOverlay | undefined {
  const code = codeOf(chip.ref);
  if (target && code === codeOf(target)) {
    return 'target';
  }
  if (marks.has(code)) {
    return 'preview';
  }
  return unmarks.has(code) ? 'struck' : undefined;
}

const NO_PLAN: UpToPlan = { mark: [], unmark: [] };

/**
 * The season's episodes to pick "up to". The series page's dialog previews
 * a `target` and its `plan`; without a target (the welcome's card) a press
 * picks at once, so a chip is an action, not a toggle.
 */
export const UpToChips = memo(function UpToChips({
  chips,
  onPick,
  plan = NO_PLAN,
  target,
  titleOf,
}: Readonly<{
  chips: ReadonlyArray<SheetChip>;
  target?: EpisodeRef | null;
  plan?: UpToPlan;
  titleOf: (ref: EpisodeRef) => string | undefined;
  onPick: (ref: EpisodeRef) => void;
}>) {
  const marks = new Set(plan.mark.map(codeOf));
  const unmarks = new Set(plan.unmark.map(codeOf));
  return (
    <div className="flex flex-wrap gap-1.5">
      {chips.map((chip) => {
        const overlay = overlayOf(chip, target ?? null, marks, unmarks);
        // Next up's ring would compete with the target's: drawn as not watched
        const drawn: SheetChip =
          chip.state === 'nx' ? { ref: chip.ref, state: '' } : chip;
        const aria = `Up to ${episodeLabel(chip.ref, titleOf(chip.ref))}`;
        const pick = () => onPick(chip.ref);
        const pressed = target === undefined ? undefined : overlay === 'target';
        // the dialog's chips size to their label, not to the editor's columns
        return (
          <EpisodeChip
            aria-label={aria}
            aria-pressed={pressed}
            chip={drawn}
            className="min-w-[58px]"
            key={chip.ref.episodeNumber}
            onClick={pick}
            overlay={overlay}
          />
        );
      })}
    </div>
  );
});

export const UpToKinds = memo(function UpToKinds({
  kind,
  onPick,
  time,
}: Readonly<{
  kind: UpToKind;
  time: string;
  onPick: (kind: UpToKind) => void;
}>) {
  return (
    <div
      aria-label="When"
      className="grid grid-cols-3 gap-2 max-sm:grid-cols-1"
      role="radiogroup"
    >
      {UP_TO_KINDS.map((option) => {
        const pick = () => onPick(option.kind);
        const detail = option.detail.replace('{time}', time);
        const checked = option.kind === kind;
        return (
          <button
            aria-checked={checked}
            className="flex min-w-0 cursor-pointer flex-col items-start gap-1 rounded-12 bg-white/5 p-3 text-left transition-[background-color,box-shadow,scale] duration-150 ease-out hover:bg-white/10 active:scale-96 aria-checked:bg-white/12 aria-checked:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.5)]"
            key={option.kind}
            onClick={pick}
            role="radio"
            type="button"
          >
            {/* the New badge wraps under a long label in a narrow column
                instead of running past the card */}
            <b className="inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 text-body-sm font-semibold">
              <span className="whitespace-nowrap">{option.label}</span>
              {option.isNew ? <Badge>New</Badge> : null}
            </b>
            <span className="text-caption text-white/60">{detail}</span>
          </button>
        );
      })}
    </div>
  );
});

UpToTabs.displayName = 'UpToTabs';
UpToChips.displayName = 'UpToChips';
UpToKinds.displayName = 'UpToKinds';
