import { SETUP_PARTS } from '@tvseri.es/schemas';

import { ButtonFace, PULSE, TextLine } from '@/components/ui/ghost/ghosts';
import { arrowRightGlyph } from '@/components/ui/icon/glyphs';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { SETUP_COPY } from '@/lib/welcome/copy';

import {
  SETUP_BAR,
  SETUP_BARS,
  SETUP_CARD,
  SETUP_COPY_WRAP,
  SETUP_EYEBROW,
  SETUP_LEFT,
  SETUP_SLOT,
  SETUP_STAGE,
} from './setupLayout';

const BAR = cn(SETUP_BAR, GHOST_FILL);
const POSTER_SIDE = cn('h-[126px] w-[84px] rounded-10', GHOST_FILL);
const POSTER_CENTER = cn('h-[144px] w-[96px] rounded-10', GHOST_FILL);

/**
 * The card before it streams in: exact `SETUP_CARD` box, eyebrow + five bars,
 * headline + two body lines, primary CTA ghost and right-hand stage ghost so
 * the real card lands in place with zero shift (`e2e/placeholders-home.spec.ts`).
 */
export default function SetupRowGhost({
  className,
}: Readonly<{ className?: string }>) {
  const classes = cn(PULSE, className);
  return (
    <div aria-hidden className={classes} data-placeholder={SETUP_SLOT}>
      <div className={SETUP_CARD}>
        <div className={SETUP_LEFT}>
          <div className={SETUP_EYEBROW}>
            <span className="inline-flex items-center gap-2 text-body-sm font-medium text-white/90">
              <span className="size-[7px] shrink-0 rounded-full bg-white/15" />
              {SETUP_COPY.title}
            </span>
            <TextLine className="text-body-sm" width="w-20" />
            <span className={SETUP_BARS}>
              {SETUP_PARTS.map((part) => (
                <span className={BAR} key={part} />
              ))}
            </span>
          </div>

          <div className={cn(SETUP_COPY_WRAP, 'w-full')}>
            <TextLine
              className="text-title-2 md:text-[26px] md:leading-8"
              width="w-60 max-w-full"
            />
            <TextLine className="text-body-sm" width="w-[420px] max-w-full" />
            <TextLine className="text-body-sm" width="w-64 max-w-full" />
          </div>

          <ButtonFace
            className="mt-0.5 max-md:w-full max-md:justify-center"
            size="md"
            trailingIcon={arrowRightGlyph}
            variant="primary"
          >
            {SETUP_COPY.steps.watching.action}
          </ButtonFace>
        </div>

        <div className={SETUP_STAGE}>
          <div className="flex items-center gap-3">
            <span className={POSTER_SIDE} />
            <span className={POSTER_CENTER} />
            <span className={POSTER_SIDE} />
          </div>
        </div>
      </div>
    </div>
  );
}
