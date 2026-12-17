'use client';

import { AnimatePresence } from 'motion/react';
import { useCallback, useId, useState } from 'react';

import HowItWorksDrawing from '@/components/extension/HowItWorksDrawing';
import { HOW_IT_WORKS } from '@/components/extension/howItWorksWords';
import FoldPresence from '@/components/motion/FoldPresence';
import ExpandChevron from '@/components/ui/icon/ExpandChevron';
import { lockGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';

/**
 * How it works at the wallet's end once anything is connected
 * (`passes-spec` §1.8): one 56 row that opens the shipped drawing in place
 * under it, the drawing's column, never a redrawing.
 */
export default function HowItWorksRow() {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const toggle = useCallback(() => setOpen((now) => !now), []);
  return (
    <div className="flex flex-col">
      <button
        aria-controls={panel}
        aria-expanded={open}
        className="flex h-14 w-full cursor-pointer items-center gap-3 rounded-16 bg-white/5 px-4 text-left text-body-sm font-medium transition-colors duration-150 hover:bg-white/8"
        onClick={toggle}
        type="button"
      >
        <Icon className="text-white/80" glyph={lockGlyph} size={14} />
        <span className="flex-1">{HOW_IT_WORKS.title}</span>
        <ExpandChevron className="text-white/80" open={open} size={14} />
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <FoldPresence key="drawing">
            <div className="mt-3 rounded-16 bg-white/5 p-4" id={panel}>
              <HowItWorksDrawing column />
            </div>
          </FoldPresence>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
