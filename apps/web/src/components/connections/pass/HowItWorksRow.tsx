'use client';

import { openHowItWorksProps } from '@/components/extension/HowItWorks';
import { HOW_IT_WORKS } from '@/components/extension/howItWorksWords';
import { chevronRightGlyph, lockGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';

/**
 * How it works at the wallet's end once anything is connected
 * (`passes-spec` §1.8): one 56 row that opens the shipped dialog, which the
 * page mounts (`HowItWorksDialog`).
 */
export default function HowItWorksRow() {
  return (
    <button
      className="flex h-14 w-full cursor-pointer items-center gap-3 rounded-16 bg-white/5 px-4 text-left text-body-sm font-medium transition-colors duration-150 hover:bg-white/8"
      type="button"
      {...openHowItWorksProps}
    >
      <Icon className="text-white/80" glyph={lockGlyph} size={14} />
      <span className="flex-1">{HOW_IT_WORKS.title}</span>
      <Icon className="text-white/80" glyph={chevronRightGlyph} size={14} />
    </button>
  );
}
