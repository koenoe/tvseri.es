'use client';

import { formatDuration } from '@tvseri.es/utils';
import Image from 'next/image';
import { useState } from 'react';

import CrossFade from '@/components/motion/CrossFade';
import Button from '@/components/ui/button/Button';
import { refreshGlyph } from '@/components/ui/icon/glyphs';

import type { BingeChoice } from '@/lib/home/bingeChoices';
import {
  ANOTHER_LABEL,
  BINGE_ANOTHER,
  BINGE_ANOTHER_LABEL,
  BINGE_HEAD,
  BINGE_POSTER,
  BINGE_SHOW,
  BINGE_SHOW_FACTS,
  BINGE_SHOW_TITLE,
} from './layout';

/** The show's part of the head: it swaps as a whole when the show does */
const SHOW_SWAP = 'flex min-w-0 items-center gap-3';

/** "186 episodes · 76h 39m" */
const showFacts = (choice: BingeChoice) => {
  const episodes = choice.seasons.reduce((sum, count) => sum + count, 0);
  return `${episodes} episodes · ${formatDuration(episodes * choice.runtime)}`;
};

/**
 * The show being planned (its poster, title and size; not a link: the
 * card's button opens it) and, when the day has more than one, Another
 * show, which steps to the next and wraps around. Without it the head
 * keeps its height (the poster sets it).
 */
export default function BingeHead({
  choice,
  next,
  onNext,
}: Readonly<{
  choice: BingeChoice;
  /** the show Another show goes to; null with one show */
  next: BingeChoice | null;
  onNext: () => void;
}>) {
  // Empty until Another show: the first title is read with the page, not twice
  const [announced, setAnnounced] = useState('');
  const another = next ? `${ANOTHER_LABEL}: ${next.title}` : undefined;
  const step = () => {
    setAnnounced(next?.title ?? '');
    onNext();
  };
  return (
    <div className={BINGE_HEAD}>
      {/* always there: a region that appears with its text is not reliably announced */}
      <p aria-live="polite" className="sr-only">
        {announced}
      </p>
      <CrossFade
        className={SHOW_SWAP}
        frame="min-w-0 flex-1"
        swapKey={choice.id}
      >
        <span className={BINGE_POSTER}>
          {choice.poster ? (
            <Image
              alt=""
              className="object-cover"
              fill
              sizes="40px"
              src={choice.poster}
            />
          ) : null}
        </span>
        <span className={BINGE_SHOW}>
          <b className={BINGE_SHOW_TITLE}>{choice.title}</b>
          <span className={BINGE_SHOW_FACTS}>{showFacts(choice)}</span>
        </span>
      </CrossFade>
      {next ? (
        <Button
          aria-label={another}
          className={BINGE_ANOTHER}
          icon={refreshGlyph}
          onClick={step}
          size="sm"
          variant="tonal"
        >
          <span className={BINGE_ANOTHER_LABEL}>{ANOTHER_LABEL}</span>
        </Button>
      ) : null}
    </div>
  );
}
