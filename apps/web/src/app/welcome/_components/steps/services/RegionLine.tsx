import { AnimatePresence } from 'motion/react';

import FoldPresence from '@/components/motion/FoldPresence';
import Flag from '@/components/services/Flag';
import type { useRegionPicker } from '@/components/services/useRegionPicker';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';

import { REGION_CHANGE, REGION_LINE, REGION_TEXT } from './regionLineStyles';

/**
 * Under the picker's title: where its services are from, Change (the country
 * list folds open under it), and what a switch left out
 */
export default function RegionLine({
  code,
  country,
  dropped,
  line,
  picker,
}: Readonly<{
  code: string;
  country: string;
  /** What the last region switch left out; null: nothing */
  dropped: string | null;
  line: string;
  picker: ReturnType<typeof useRegionPicker>;
}>) {
  const changeLabel = fill(WELCOME_COPY.region.changeLabel, { country });
  return (
    <div className="flex flex-col gap-3.5">
      <div className={REGION_LINE}>
        <span className="flex h-5 shrink-0 items-center">
          <Flag className="h-3.5 w-5" code={code} />
        </span>
        <p className={REGION_TEXT}>
          {line}{' '}
          <button
            aria-controls={picker.controls}
            aria-expanded={picker.open}
            aria-label={changeLabel}
            className={REGION_CHANGE}
            onClick={picker.toggle}
            onFocus={picker.preload}
            onPointerEnter={picker.preload}
            ref={picker.button}
            type="button"
          >
            {WELCOME_COPY.region.change}
          </button>
        </p>
      </div>
      {dropped ? (
        <p className="text-meta text-white/60" role="status">
          {dropped}
        </p>
      ) : null}
      <AnimatePresence initial={false}>
        {picker.open ? (
          <FoldPresence key="picker">
            <div className="pb-1">{picker.list}</div>
          </FoldPresence>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
