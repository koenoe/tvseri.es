'use client';

import { episodeNumbersOf } from '@tvseri.es/utils';
import { memo } from 'react';
import EpisodeChip from '@/components/marking/EpisodeChip';
import {
  ChipGlyphSpace,
  type ChipOverlay,
  markChipClass,
} from '@/components/marking/MarkChip';
import { FLAT, PULSE } from '@/components/ui/ghost/ghosts';
import cn from '@/lib/cn';
import {
  chipLabel,
  isWatchedChip,
  type SheetChip,
} from '@/lib/marking/history/chips';
import { type RunCommit, runSpan } from './paint';
import { useSheetUi, useSheetUiStore } from './sheetUi';
import usePaintGesture from './usePaintGesture';

const CHIP_LAYOUT =
  'w-full min-w-14 max-sm:w-auto max-sm:min-w-12 max-sm:px-1.5';

/** The grid's layout, the same for its ghost so nothing shifts */
const GRID =
  'grid select-none grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-2 max-sm:flex max-sm:flex-wrap max-sm:gap-[5px]';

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
        // watched and "I don't remember" chips are pressed (`aria-pressed`)
        const pressed = isWatchedChip(chip.state);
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
  episodeNumbers,
  seasonNumber,
}: Readonly<{
  count: number;
  /** The season's first episode number (TMDB numbers some shows on). */
  first: number;
  episodeNumbers?: ReadonlyArray<number>;
  seasonNumber: number;
}>) {
  return (
    <div aria-hidden="true" className={GHOST_GRID} data-chip-ghost="">
      {episodeNumbersOf(
        { episodeNumbers, firstEpisodeNumber: first },
        count,
      ).map((episodeNumber) => (
        <span className={GHOST_CHIP} key={episodeNumber}>
          <ChipGlyphSpace />
          {chipLabel({ episodeNumber, seasonNumber })}
        </span>
      ))}
    </div>
  );
}

const ChipGridMemo = memo(ChipGrid);
ChipGridMemo.displayName = 'ChipGrid';

export default ChipGridMemo;
