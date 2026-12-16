import { AnimatePresence } from 'motion/react';

import FoldPresence from '@/components/motion/FoldPresence';
import Flag from '@/components/services/Flag';
import type { useRegionPicker } from '@/components/services/useRegionPicker';
import { HIT_Y } from '@/components/ui/button/hitArea';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';

const CHANGE_CLASS = `${HIT_Y[12]} relative cursor-pointer whitespace-nowrap text-meta font-medium text-white/80 underline decoration-white/30 underline-offset-3 transition-colors hover:text-white`;

const LINE_CLASS = 'flex items-start gap-2 text-meta text-white/60';
/**
 * The line wraps with Change at its end, never cut off; below `sm` it holds
 * two lines (most countries and origins take two there), so its ghost
 * (`ServicesGhost`) is the same height whatever the words
 */
const TEXT_CLASS = 'min-w-0 text-pretty max-sm:min-h-10';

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
      <div className={LINE_CLASS}>
        <span className="flex h-5 shrink-0 items-center">
          <Flag className="h-3.5 w-5" code={code} />
        </span>
        <p className={TEXT_CLASS}>
          {line}{' '}
          <button
            aria-controls={picker.controls}
            aria-expanded={picker.open}
            aria-label={changeLabel}
            className={CHANGE_CLASS}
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
