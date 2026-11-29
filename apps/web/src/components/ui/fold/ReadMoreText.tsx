'use client';

import { useRef, useState } from 'react';

import useBackCloses from '@/components/ui/dialog/useBackCloses';
import { createLoader } from '@/lib/lazy/createLoader';
import { useLoader } from '@/lib/lazy/useLoader';
import useOpenedOnce from '@/lib/lazy/useOpenedOnce';

import ClampedText, { type ClampFit, type ReadMore } from './ClampedText';

// A plain loader, not `next/dynamic`: a chunk that failed is tried again on
// the next press
const sheet = createLoader(() =>
  import('./TextSheet').then((module) => module.default),
);

/**
 * Long prose clamped to three lines with a quiet Read more under it (only
 * when the clamp cuts it) that opens the whole text, in paragraphs, in a
 * panel headed `title` (`TextSheet`), whose it is under it on desktop
 * (`subtitle`): the show page's synopsis, the person page's biography. The
 * sheet's code loads on a sign of intent or the press; Back closes it, as
 * every side panel.
 */
export default function ReadMoreText({
  className,
  fit,
  subtitle,
  text,
  textClassName,
  title,
}: Readonly<{
  className?: string;
  fit: ClampFit;
  /** Whose text it is (the show's title, the person's name), on desktop */
  subtitle: string;
  text: string;
  textClassName: string;
  /** The sheet's heading: what the text is ("Synopsis", "Biography") */
  title: string;
}>) {
  const [open, setOpen] = useState(false);
  const opened = useOpenedOnce(open);
  const [Sheet, loadSheet] = useLoader(sheet, open);
  const opener = useRef<HTMLElement | null>(null);
  const dismiss = useBackCloses(open, () => setOpen(false));
  const handleOpenChange = (next: boolean) => {
    if (!next) {
      dismiss();
    }
  };
  const readMore: ReadMore = {
    open: (button) => {
      opener.current = button;
      loadSheet();
      setOpen(true);
    },
    preload: sheet.preload,
  };
  const restoreFocus = () => opener.current;
  return (
    <>
      <ClampedText
        className={className}
        fit={fit}
        readMore={readMore}
        text={text}
        textClassName={textClassName}
      />
      {opened && Sheet ? (
        <Sheet
          onOpenChange={handleOpenChange}
          open={open}
          restoreFocus={restoreFocus}
          subtitle={subtitle}
          text={text}
          title={title}
        />
      ) : null}
    </>
  );
}
