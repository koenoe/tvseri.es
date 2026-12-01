'use client';

import { type ReactNode, useId } from 'react';

import cn from '@/lib/cn';

import { DialogCloseCircle } from './DialogClose';
import { SIDE_MOTION, SIDE_SCRIM_MOTION } from './dialogMotion';
import { BACKDROP, SHADOW, SURFACE } from './dialogStyles';
import ModalShell from './ModalShell';
import SheetHandle from './SheetHandle';

/**
 * The bottom sheet's height on phones: `tall` always 80% of the screen (a
 * list that loads in, so the sheet never grows under the finger), `fit` its
 * content's, up to that (a short synopsis isn't an empty sheet).
 */
type PhoneHeight = 'fit' | 'tall';

const PHONE_HEIGHT: Readonly<Record<PhoneHeight, string>> = {
  fit: 'max-md:max-h-[80dvh]',
  tall: 'max-md:h-[80dvh]',
};

const PANEL = {
  phone:
    'max-md:w-full max-md:self-end max-md:rounded-t-[24px] max-md:px-gutter max-md:pt-2.5 max-md:shadow-[0_-20px_40px_rgb(0_0_0/0.4)]',
  // 480px: "The Lord of the Rings: The Rings of Power · 311 people" needs
  // 443 with the padding and the ✕
  side: 'md:h-dvh md:w-120 md:max-w-full md:self-stretch md:justify-self-end md:border-white/8 md:border-l',
} as const;

/**
 * The title row, then a hairline at both widths: the list scrolls under it.
 * On a phone the row stays 36px and the line sits 10px under it, spanning
 * the sheet edge to edge (the gutter is the panel's padding, so the header
 * steps out of it and back in).
 */
const HEADER =
  'flex shrink-0 items-center justify-between gap-3 border-white/8 border-b max-md:-mx-gutter max-md:box-content max-md:h-9 max-md:px-gutter max-md:pb-2.5 md:h-19 md:pr-6 md:pl-8';

const TITLE = 'font-semibold text-[17px] leading-6 md:text-[20px] md:leading-7';

/**
 * The side panel's second line (white/60, the app's contrast floor); the
 * sheet has none. A longer line wraps, balanced.
 */
const SUBTITLE =
  'mt-0.5 text-[13px] text-white/60 leading-[18px] max-md:hidden text-balance';

/**
 * The body's scroll: it carries the side space itself (the gutter on phones,
 * 32px in the panel), so a row's hover fill that reaches past the text edge
 * stays inside it; nothing ever scrolls sideways. No top padding: Safari
 * sticks a sticky heading below it (Chrome at the edge), which let rows show
 * above the stuck heading; the content carries that space instead.
 */
const SCROLL =
  'min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain pb-8 max-md:-mx-gutter max-md:px-gutter md:px-8';

/**
 * One panel in two shapes: below md a bottom sheet (24px top corners, the
 * grab handle; it swipes down to close, `phoneHeight` sets how tall), from
 * md a 480px side panel the full height on the right, sliding in as every
 * side panel does. A title, on desktop a second line (`subtitle`) under it,
 * the ✕, and the scrolling body (`children`). The show page's cast & crew
 * and Your circle, the synopsis and the biography read whole. Back closing it is its owner's
 * (`useBackCloses`), as for every panel without a URL.
 *
 * Not `SideSheet`: that is the 600px panel with a title-2 heading, full
 * screen on phones (the watch history, the awards).
 */
export default function PanelSheet({
  children,
  onOpenChange,
  open,
  phoneHeight,
  restoreFocus,
  subtitle,
  title,
}: Readonly<{
  children: ReactNode;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  phoneHeight: PhoneHeight;
  /** Where focus goes on close when what opened it is gone */
  restoreFocus?: () => HTMLElement | null;
  /** Desktop only: what the panel is about ("The Bear · 311 people") */
  subtitle?: ReactNode;
  /** Names the panel (aria-labelledby) */
  title: string;
}>) {
  const titleId = useId();
  const panel = cn(
    'flex flex-col',
    SURFACE.sheet,
    SHADOW.sheet,
    PHONE_HEIGHT[phoneHeight],
    PANEL.phone,
    PANEL.side,
  );
  return (
    <ModalShell
      backdropClassName={BACKDROP.side}
      backdropMotion={SIDE_SCRIM_MOTION}
      labelledBy={titleId}
      motion={SIDE_MOTION}
      onOpenChange={onOpenChange}
      open={open}
      panelClassName={panel}
      restoreFocus={restoreFocus}
      sheetBelow="md"
    >
      <SheetHandle className="mb-3 self-center md:hidden" />
      <header className={HEADER}>
        <div className="min-w-0">
          <h2 className={TITLE} id={titleId}>
            {title}
          </h2>
          {subtitle ? <p className={SUBTITLE}>{subtitle}</p> : null}
        </div>
        <DialogCloseCircle size={40} />
      </header>
      <div className={SCROLL}>{children}</div>
    </ModalShell>
  );
}
