import { CROSSFADE } from '@/components/motion/lateFade';
import ExpandChevron from '@/components/ui/icon/ExpandChevron';
import type { IconSize } from '@/components/ui/icon/types';
import cn from '@/lib/cn';

/** Both words in one grid cell (one width), swapping as two layers (`CROSSFADE`) */
const WORD = cn('col-start-1 row-start-1', CROSSFADE);
const HIDDEN = cn(WORD, 'invisible opacity-0');
/**
 * Hugging the shown word: the other one is out of the flow and goes at once
 * (fading, it would show past the narrower frame), the new one fades in
 */
const HUG_HIDDEN = 'invisible absolute top-0 left-0 opacity-0';

type Words = Readonly<{
  /** the folded label: "Show all 22" */
  label: string;
  open: boolean;
  /** the open label: "Show fewer" unless the place says otherwise ("Hide") */
  openLabel?: string;
  /** Size to the shown word (the chevron follows it) rather than the wider one */
  hug?: boolean;
}>;

/**
 * A fold's two labels in one grid cell, so the control keeps its width when
 * it flips (or, with `hug`, sized to the shown one): the leaving word fades out while the new one fades in, both in
 * 150ms (`CROSSFADE`), and only the shown one is read out.
 * For a control with its own icon (Edit / Hide columns); with the turning
 * chevron, `FoldLabel`.
 */
export function FoldWords({
  hug = false,
  label,
  open,
  openLabel = 'Show fewer',
}: Words) {
  const hidden = hug ? HUG_HIDDEN : HIDDEN;
  const shown = hug ? CROSSFADE : WORD;
  const frame = hug ? 'relative whitespace-nowrap' : 'grid';
  return (
    <span className={frame}>
      <span aria-hidden={open || undefined} className={open ? hidden : shown}>
        {label}
      </span>
      <span aria-hidden={!open || undefined} className={open ? shown : hidden}>
        {openLabel}
      </span>
    </span>
  );
}

/**
 * The inside of every Show all / Show fewer button (one button in both
 * states): the two labels (`FoldWords`, sized to the shown one, so the
 * chevron sits just after "Show fewer" and the frame narrows), then the
 * chevron that turns. The button itself (its frame, `aria-expanded`, the
 * click) is the caller's.
 */
export default function FoldLabel({
  size,
  ...words
}: Words & Readonly<{ size: IconSize }>) {
  return (
    <>
      <FoldWords hug {...words} />
      <ExpandChevron open={words.open} size={size} />
    </>
  );
}
