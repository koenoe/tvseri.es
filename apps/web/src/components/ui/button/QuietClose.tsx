import { closeGlyph } from '@/components/ui/icon/glyphs';
import cn from '@/lib/cn';

import { HIT_ALL } from './hitArea';

/**
 * The × of a block on Home (`passes-spec` §1.9), placed by `className`: a 28
 * disc, its hit 40. At rest a quiet glyph; hovered, pressed or focused, a
 * brighter glyph on a faint disc, and the disc gives a little on press.
 * Colour on 140ms `easeOut`.
 */
const CLOSE = cn(
  // contrast-exempt: non-text, 1.4.11: 3.64:1 on a card's white/3 over the page (#1c2223), 3.42:1 at least on a pass; hovered 8.08:1
  'absolute z-3 flex size-7 cursor-pointer items-center justify-center rounded-full text-white/40',
  'transition-[color,background-color,scale] duration-140 ease-out',
  'hover:bg-white/8 hover:text-white/80 focus-visible:bg-white/8 focus-visible:text-white/80 active:scale-96 active:bg-white/8 active:text-white/80',
  HIT_ALL[6],
);

/** The close glyph at 14, its stroke 2.2 (the icon set draws 14 at 2) */
const GLYPH = (
  <svg
    aria-hidden="true"
    fill="none"
    height={14}
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth={2.2}
    viewBox="0 0 24 24"
    width={14}
  >
    {closeGlyph.outline}
  </svg>
);

export default function QuietClose({
  className,
  label,
  onClick,
}: Readonly<{ className: string; label: string; onClick: () => void }>) {
  const classes = cn(CLOSE, className);
  return (
    <button
      aria-label={label}
      className={classes}
      onClick={onClick}
      type="button"
    >
      {GLYPH}
    </button>
  );
}
