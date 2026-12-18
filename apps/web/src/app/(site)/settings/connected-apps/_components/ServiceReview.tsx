'use client';

import type { ConnectionUnresolvedPage } from '@tvseri.es/schemas';
import { use, useRef, useState } from 'react';
import { changeBlock } from '@/components/connections/pass/changeBlock';
import { BLOCK } from '@/components/connections/pass/pageGroups';
import { ReviewAskedContext } from '@/components/connections/ReviewAskedContext';
import RollingCount from '@/components/motion/RollingCount';
import ExpandChevron from '@/components/ui/icon/ExpandChevron';
import { checkGlyph, checklistGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { REVIEW_WORDS } from '@/lib/connections/review/words';
import { useLoader } from '@/lib/lazy/useLoader';
import { reviewListLoader } from '../_lib/reviewListLoader';
import useServiceReview from './useServiceReview';

/**
 * To review, a block of the opened pass that opens in place onto its entries
 * (`ReviewList`). `count` is the server's total, including entries not
 * loaded yet.
 */
export default function ServiceReview({
  count,
  overflow,
  page,
}: Readonly<{
  count: number;
  overflow: number;
  page: ConnectionUnresolvedPage;
}>) {
  const section = useRef<HTMLElement>(null);
  const heading = useRef<HTMLButtonElement>(null);
  const review = useServiceReview(page, count);
  const { closed, remaining } = review;
  // Review on the pass's head opens it with the list out
  const asked = use(ReviewAskedContext);
  const [heard, setHeard] = useState(0);
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState<number>();
  const [list] = useLoader(reviewListLoader, open);
  if (asked !== heard) {
    setHeard(asked);
    setOpen(true);
  }
  if (remaining === 0 && overflow === 0) {
    // The last one settled here says so, until the page is read again
    return closed.size === 0 ? null : (
      <section
        className={`${BLOCK} flex min-h-16 items-center gap-2.5 text-[15px] font-medium`}
      >
        <Icon glyph={checkGlyph} size={16} />
        {REVIEW_WORDS.allDone}
      </section>
    );
  }

  const toggle = () => changeBlock(section.current, () => setOpen(!open));
  return (
    <section className={BLOCK} ref={section}>
      <h3>
        <button
          aria-expanded={open}
          className="flex min-h-14 w-full cursor-pointer items-center gap-2.5 text-left text-body font-semibold"
          onClick={toggle}
          ref={heading}
          type="button"
        >
          <Icon glyph={checklistGlyph} size={18} />
          {REVIEW_WORDS.title}
          <span className="ml-auto text-[15px] text-white/85 tabular-nums">
            <RollingCount value={remaining} />
          </span>
          <ExpandChevron className="text-white/80" open={open} size={16} />
        </button>
      </h3>
      {open && list ? (
        <list.default
          heading={heading}
          onShown={setShown}
          overflow={overflow}
          review={review}
          section={section}
          shown={shown}
        />
      ) : null}
    </section>
  );
}
