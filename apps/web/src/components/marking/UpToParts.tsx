'use client';

import { memo } from 'react';

import { FILL_BEFORE } from '@/components/motion/fillBefore';
import Badge from '@/components/ui/button/Badge';
import ChoiceButton from '@/components/ui/button/ChoiceButton';
import {
  chevronDownGlyph,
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
import SeasonMenu from './SeasonMenu';

/** Above 5 seasons, switch from a tab strip to a compact dropdown + steppers so 6–36 season shows stay one row */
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
const SEASON_TAB = `${FILL_BEFORE} flex h-7.5 cursor-pointer items-center gap-1.5 rounded-[7px] px-3 text-body-sm font-medium text-white/60 transition-colors aria-selected:text-white aria-selected:before:bg-white/15`;

const STEP_BTN =
  'flex size-7.5 cursor-pointer items-center justify-center rounded-[7px] text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-white/70';

export const UpToTabs = memo(function UpToTabs({
  onPick,
  seasons,
  tab,
}: Readonly<{
  seasons: ReadonlyArray<Readonly<{ seasonNumber: number; state: SetState }>>;
  tab: number;
  onPick: (seasonNumber: number) => void;
}>) {
  if (seasons.length > COMPACT_SEASON_LIMIT) {
    const index = Math.max(
      0,
      seasons.findIndex((season) => season.seasonNumber === tab),
    );
    const active = seasons[index] ?? seasons[0];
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
    const options = seasons.map((season) => ({
      label: `Season ${season.seasonNumber}`,
      seasonNumber: season.seasonNumber,
      state: season.state,
    }));
    const activeDot = cn(
      'block size-1.5 shrink-0 rounded-full',
      DOT[active?.state ?? ''],
    );
    const renderTrigger = ({
      controls,
      open,
      ref,
      toggle,
    }: {
      controls: string | undefined;
      open: boolean;
      ref: React.RefObject<HTMLButtonElement | null>;
      toggle: () => void;
    }) => {
      const chevron = cn(
        'text-white/60 transition-transform duration-160',
        open && 'rotate-180',
      );
      return (
        <button
          aria-controls={controls}
          aria-expanded={open}
          aria-haspopup="listbox"
          className="flex h-7.5 cursor-pointer items-center gap-2 rounded-[7px] bg-white/14 px-3 text-body-sm font-medium text-white transition-colors hover:bg-white/18"
          onClick={toggle}
          ref={ref}
          type="button"
        >
          <i aria-hidden="true" className={activeDot} />
          <span className="tabular-nums">
            {`Season ${active?.seasonNumber ?? tab}`}
          </span>
          <span className="text-caption text-white/50 tabular-nums">
            {`/ ${seasons.length}`}
          </span>
          <Icon className={chevron} glyph={chevronDownGlyph} size={14} />
        </button>
      );
    };
    return (
      <div className="inline-flex items-center gap-1 self-start rounded-10 bg-black/25 p-1">
        <button
          aria-label="Previous season"
          className={STEP_BTN}
          disabled={!prev}
          onClick={goPrev}
          type="button"
        >
          <Icon glyph={chevronLeftGlyph} size={14} />
        </button>
        <SeasonMenu
          ariaLabel="Choose season"
          onPick={onPick}
          options={options}
          selected={active?.seasonNumber ?? null}
          trigger={renderTrigger}
        />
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
  }

  return (
    <div
      className="flex flex-wrap gap-1 self-start rounded-10 bg-black/25 p-1"
      role="tablist"
    >
      {seasons.map((season) => {
        const on = season.seasonNumber === tab;
        const dot = cn('block size-1.5 rounded-full', DOT[season.state]);
        const pick = () => onPick(season.seasonNumber);
        return (
          <ChoiceButton
            aria-selected={on}
            className={SEASON_TAB}
            key={season.seasonNumber}
            on={on}
            onClick={pick}
            role="tab"
          >
            <i aria-hidden="true" className={dot} />
            {`Season ${season.seasonNumber}`}
          </ChoiceButton>
        );
      })}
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

export const UpToChips = memo(function UpToChips({
  chips,
  onPick,
  plan,
  target,
  titleOf,
}: Readonly<{
  chips: ReadonlyArray<SheetChip>;
  target: EpisodeRef | null;
  plan: UpToPlan;
  titleOf: (ref: EpisodeRef) => string | undefined;
  onPick: (ref: EpisodeRef) => void;
}>) {
  const marks = new Set(plan.mark.map(codeOf));
  const unmarks = new Set(plan.unmark.map(codeOf));
  return (
    <div className="flex flex-wrap gap-1.5">
      {chips.map((chip) => {
        const overlay = overlayOf(chip, target, marks, unmarks);
        // Next up's ring would compete with the target's: drawn as not watched
        const drawn: SheetChip =
          chip.state === 'nx' ? { ref: chip.ref, state: '' } : chip;
        const aria = `Up to ${episodeLabel(chip.ref, titleOf(chip.ref))}`;
        const pick = () => onPick(chip.ref);
        const isTarget = overlay === 'target';
        // the dialog's chips size to their label, not to the editor's columns
        return (
          <EpisodeChip
            aria-label={aria}
            aria-pressed={isTarget}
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
