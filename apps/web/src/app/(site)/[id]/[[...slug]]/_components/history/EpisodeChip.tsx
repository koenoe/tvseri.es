'use client';

import { type ComponentProps, memo } from 'react';

import { chipLabel, type SheetChip } from '@/lib/marking/history/chips';
import {
  ChipGlyph,
  type ChipOverlay,
  ChipText,
  markChipClass,
} from './MarkChip';

type EpisodeChipProps = Omit<ComponentProps<'button'>, 'children' | 'type'> &
  Readonly<{
    chip: SheetChip;
    overlay?: ChipOverlay;
  }>;

/**
 * One episode's chip, for the editor's grid and Up to here alike; not aired
 * yet takes no click and no tab stop. The caller gives the layout, the name
 * and what pressed means. Its own module, so a test can count renders via
 * `markChipClass`.
 */
function EpisodeChip({
  chip,
  className,
  onClick,
  overlay,
  ...rest
}: EpisodeChipProps) {
  const classes = markChipClass(chip.state, overlay, className);
  const na = chip.state === 'na';
  const unavailable = na || undefined;
  const click = na ? undefined : onClick;
  // nothing to press before it airs, so no tab stop
  const tabIndex = na ? -1 : undefined;
  const struck = chip.state === 'sk' || overlay === 'struck';
  return (
    <button
      aria-disabled={unavailable}
      className={classes}
      onClick={click}
      tabIndex={tabIndex}
      type="button"
      {...rest}
    >
      <ChipGlyph overlay={overlay} state={chip.state} />
      <ChipText struck={struck}>{chipLabel(chip.ref)}</ChipText>
    </button>
  );
}

const EpisodeChipMemo = memo(EpisodeChip);
EpisodeChipMemo.displayName = 'EpisodeChip';

export default EpisodeChipMemo;
