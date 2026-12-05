'use client';

import { useRef } from 'react';

import useLazySheet from '@/components/ui/dialog/useLazySheet';
import { createLoader } from '@/lib/lazy/createLoader';
import ClampedText, { type ReadMore } from './ClampedText';
import type { ClampFit } from './clampLayout';

// A plain loader, not `next/dynamic`: a chunk that failed is tried again on
// the next press
const sheet = createLoader(() =>
  import('./TextSheet').then((module) => module.default),
);

/**
 * The sheet's code loads on a sign of intent or the press; Back closes it, as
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
  const { onOpenChange, open, Sheet, show } = useLazySheet(sheet);
  const opener = useRef<HTMLElement | null>(null);
  const readMore: ReadMore = {
    open: (button) => {
      opener.current = button;
      show();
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
      {Sheet ? (
        <Sheet
          onOpenChange={onOpenChange}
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
