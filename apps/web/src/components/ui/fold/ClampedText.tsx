'use client';

import { useId, useRef } from 'react';

import { HIT_ALL } from '@/components/ui/button/hitArea';
import cn from '@/lib/cn';

import { CLAMP_GAP, READ_MORE_ROW } from './clampLayout';
import FoldLabel from './FoldLabel';
import useClampFold from './useClampFold';

/**
 * The longest text, in characters, that three lines always hold: `base` at
 * every width, `md` from the md breakpoint up when the text runs wider there.
 */
export type ClampFit = Readonly<{ base: number; md?: number }>;

/**
 * Phones read the whole text in the caller's sheet: `open` gets the Read
 * more button (focus goes back to it on close), `preload` fetches the
 * sheet's code on a sign of intent.
 */
export type ReadMore = Readonly<{
  open: (opener: HTMLElement) => void;
  preload: () => void;
}>;

type Props = Readonly<{
  /** the wrapper's classes: its place in the caller's layout */
  className?: string;
  fit: ClampFit;
  /** Below md, Read more opens the text in a sheet instead of in place */
  readMore?: ReadMore;
  text: string;
  /** the text's own type and colour */
  textClassName: string;
}>;

/**
 * Before the clamp is measured (the server render and hydration) the toggle
 * follows the text's length per breakpoint, so a text that clearly fits
 * paints without it and one that clearly overflows paints with it.
 */
export function guessToggleClass(
  length: number,
  { base, md = base }: ClampFit,
): string | null {
  const overBase = length > base;
  const overMd = length > md;
  if (!(overBase || overMd)) {
    return null;
  }
  return cn(!overBase && 'max-md:hidden', !overMd && 'md:hidden');
}

/** About 24px tall, 40 to the pointer */
const TOGGLE = `${HIT_ALL[8]} relative inline-flex cursor-pointer items-center gap-1 text-body-sm font-medium text-white`;

/** The quiet link: the meta type's 20px line, 32px to the pointer */
const READ_MORE = cn(
  HIT_ALL[6],
  READ_MORE_ROW,
  'relative inline-flex cursor-pointer items-center text-meta text-white/60 transition-colors hover:text-white/80',
);

/**
 * Text clamped to three lines with More / Less under it, only when the clamp
 * cuts it. Once mounted the clamp's real overflow decides, again whenever its
 * width or the font changes. It opens and shuts at the fold's pace
 * (`useClampFold`). A click on the clamped text opens it too; the button is
 * the accessible way.
 *
 * With `readMore` (the show page's synopsis) a quiet Read more takes More's
 * place at every width and opens the whole text in the caller's sheet; the
 * text stays clamped and never opens in place.
 */
export default function ClampedText({
  className,
  fit,
  readMore,
  text,
  textClassName,
}: Props) {
  const id = useId();
  const ref = useRef<HTMLParagraphElement>(null);
  const readMoreRef = useRef<HTMLButtonElement>(null);
  const { clamped, clipped, moving, open, toggle } = useClampFold(ref);

  const guess = guessToggleClass(text.length, fit);
  const folded = clipped === true && clamped;
  const classes = cn(
    'w-full',
    textClassName,
    clamped && 'line-clamp-3',
    moving && 'overflow-hidden',
    folded && 'cursor-pointer',
  );
  const cut = clipped === null ? guess !== null : clipped;
  const sheet = readMore !== undefined;
  const showToggle = !sheet && (!clamped || cut);
  const guessClasses = clipped === null && guess;
  const toggleClasses = cn(TOGGLE, guessClasses);
  const readMoreClasses = cn(READ_MORE, guessClasses);
  const openSheet = () => {
    if (readMoreRef.current) {
      readMore?.open(readMoreRef.current);
    }
  };
  // A convenience for pointers only: selecting text must not open it
  const openFromText = () => {
    if (!folded || window.getSelection()?.toString()) {
      return;
    }
    if (sheet) {
      openSheet();
    } else {
      toggle();
    }
  };

  const wrapperClasses = cn('flex flex-col items-start', CLAMP_GAP, className);

  return (
    <div className={wrapperClasses}>
      {/* No key handler: the More button is the keyboard and screen reader path */}
      <p className={classes} id={id} onClick={openFromText} ref={ref}>
        {text}
      </p>
      {showToggle ? (
        <button
          aria-controls={id}
          aria-expanded={open}
          className={toggleClasses}
          onClick={toggle}
          type="button"
        >
          <FoldLabel label="More" open={open} openLabel="Less" size={13} />
        </button>
      ) : null}
      {sheet && cut ? (
        <button
          aria-haspopup="dialog"
          className={readMoreClasses}
          onClick={openSheet}
          onFocus={readMore.preload}
          onPointerEnter={readMore.preload}
          ref={readMoreRef}
          type="button"
        >
          Read more
        </button>
      ) : null}
    </div>
  );
}
