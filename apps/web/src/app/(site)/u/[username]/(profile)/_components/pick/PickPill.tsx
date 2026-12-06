import cn from '@/lib/cn';

import { PICK_PILL } from './pickStyles';

/** Picked, the pill turns white (the page names the pick) */
const PICKED = 'bg-white text-ink';

/**
 * A pill that opens a pick's sheet (`PickSheet`): History's Came from,
 * Watching's Status. Words only, picked or not, so it never changes width;
 * its name says the pick (`Came from: Plex`).
 */
export default function PickPill({
  label,
  name,
  onOpen,
  picked,
}: Readonly<{
  label: string;
  /** What it reads out once picked; else its label */
  name?: string;
  onOpen: () => void;
  picked: boolean;
}>) {
  const classes = cn(PICK_PILL, 'pl-3', picked && PICKED);
  return (
    <button
      aria-haspopup="dialog"
      aria-label={name}
      className={classes}
      onClick={onOpen}
      type="button"
    >
      {label}
    </button>
  );
}
