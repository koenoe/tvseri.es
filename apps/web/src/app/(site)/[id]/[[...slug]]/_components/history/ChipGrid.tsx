'use client';

import { memo } from 'react';

import { FLAT, PULSE } from '@/components/ui/ghost/ghosts';
import cn from '@/lib/cn';

import { chipLabel, isPressedChip, type SheetChip } from './chips';
import EpisodeChip from './EpisodeChip';
import { ChipGlyphSpace, type ChipOverlay, markChipClass } from './MarkChip';
import { type RunCommit, runSpan } from './paint';
import { useSheetUi, useSheetUiStore } from './sheetUi';
import usePaintGesture from './usePaintGesture';

const CHIP_LAYOUT =
  'w-full min-w-14 max-sm:w-auto max-sm:min-w-12 max-sm:px-1.5';

/** The grid's layout, the same for its ghost so nothing shifts */
const GRID =
  'grid select-none grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-2 max-sm:flex max-sm:flex-wrap max-sm:gap-[5px]';

/**
 * One season's episode chip grid and its paint gesture (`usePaintGesture`):
 * a tap is a click (`onTap`); a drag paints a consecutive run, the first
 * chip deciding, and the release applies it per mode (`onCommit`). The run's
 * highlight is a class.
 */
function ChipGrid({
  chips,
  onCommit,
  onTap,
  seasonNumber,
  titles,
}: Readonly<{
  seasonNumber: number;
  chips: ReadonlyArray<SheetChip>;
  /** Tooltip / accessible name per chip, same order. */
  titles: ReadonlyArray<string>;
  onTap: (chip: SheetChip) => void;
  onCommit: (commit: RunCommit) => void;
}>) {
  const store = useSheetUiStore();
  const run = useSheetUi((state) =>
    state.run?.seasonNumber === seasonNumber ? state.run : null,
  );
  const mode = useSheetUi((state) => state.mode);
  const handlers = usePaintGesture({
    chips,
    onCommit,
    onTap,
    seasonNumber,
    store,
  });

  const span = run ? runSpan(mode, run) : null;
  const unmarking = run?.direction === 'unmark' && mode !== 'upto';
  const classes = cn(GRID, run ? 'touch-none' : 'touch-pan-y');

  return (
    // the chips' own drag (a run), never the sheet's swipe
    <div className={classes} data-no-sheet-swipe="" {...handlers}>
      {chips.map((chip, index) => {
        const painted =
          span !== null &&
          index >= span[0] &&
          index <= span[1] &&
          chip.state !== 'na';
        const overlay: ChipOverlay | undefined = painted
          ? unmarking
            ? 'unrun'
            : 'run'
          : undefined;
        const title = titles[index] ?? '';
        const pressed = isPressedChip(chip.state);
        // nothing to press before it airs, so no tab stop in the grid
        const tabIndex = chip.state === 'na' ? -1 : undefined;
        // the paint gesture finds the chip under the pointer by `data-chip`
        return (
          <EpisodeChip
            aria-label={title}
            aria-pressed={pressed}
            chip={chip}
            className={CHIP_LAYOUT}
            data-chip={index}
            key={chip.ref.episodeNumber}
            overlay={overlay}
            tabIndex={tabIndex}
            title={title}
          />
        );
      })}
    </div>
  );
}

const GHOST_GRID = cn(GRID, PULSE);
const GHOST_CHIP = markChipClass('', undefined, cn(CHIP_LAYOUT, FLAT));

/**
 * The grid until the viewer's marks have seeded the show: one flat chip per
 * episode in the chip's box (its glyph's space and label size it, unseen),
 * nothing pressable
 */
export function ChipGridGhost({
  count,
  first,
  seasonNumber,
}: Readonly<{
  count: number;
  /** The season's first episode number (TMDB numbers some shows on). */
  first: number;
  seasonNumber: number;
}>) {
  return (
    <div aria-hidden="true" className={GHOST_GRID} data-chip-ghost="">
      {Array.from({ length: count }, (_, index) => (
        <span className={GHOST_CHIP} key={index}>
          <ChipGlyphSpace />
          {chipLabel({ episodeNumber: first + index, seasonNumber })}
        </span>
      ))}
    </div>
  );
}

const ChipGridMemo = memo(ChipGrid);
ChipGridMemo.displayName = 'ChipGrid';

export default ChipGridMemo;
