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

/**
 * Held only while the card was open when Home or the profile last drew it on
 * this browser (`data-setup`, `htmlHints.ts`); nothing for everyone else
 */
const HELD = 'hidden [html[data-setup]_&]:block';
const BAR = cn(SETUP_BAR, GHOST_FILL);
/**
 * The body runs to three lines on a phone, but for the two short steps'
 * (`data-setup` names the next step); two from the card's 680px
 */
const THIRD_LINE =
  'text-body-sm @[680px]:hidden [html[data-setup=services]_&]:hidden [html[data-setup=username]_&]:hidden';
const TILES = [0, 1, 2, 3, 4, 5] as const;
const TILE = cn('size-12 rounded-[13px] md:size-15 md:rounded-16', GHOST_FILL);

/**
 * The card before it streams in, on its own `SETUP_CARD` box: the eyebrow and
 * five bars, the heading and the body's lines, the CTA, and one stage for every
 * step (a 3×2 tile grid, the services step's; the stage's `min-h` gives every
 * step's preview the same height, and it is hidden where the card's is).
 */
export default function SetupRowGhost({
  className,
}: Readonly<{ className?: string }>) {
  const classes = cn('@container', PULSE, HELD, className);
  return (
    <div aria-hidden className={classes} data-placeholder={SETUP_SLOT}>
      <div className={SETUP_CARD}>
        <div className={SETUP_LEFT}>
          <div className={SETUP_EYEBROW}>
            <span className="inline-flex items-center gap-2.5 text-title-3 whitespace-nowrap text-white">
              <span className="size-2 shrink-0 rounded-full bg-white/15" />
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
            <TextLine className="text-title-2" width="w-60 max-w-full" />
            {/* one paragraph: its lines sit on each other, no gap */}
            <span className="flex flex-col">
              <TextLine className="text-body-sm" width="w-[420px] max-w-full" />
              <TextLine className="text-body-sm" width="w-64 max-w-full" />
              <TextLine className={THIRD_LINE} width="w-40" />
            </span>
          </div>

          <ButtonFace
            className="mt-0.5 w-full justify-center @[680px]:w-auto @[680px]:justify-start"
            size="md"
            trailingIcon={arrowRightGlyph}
            variant="primary"
          >
            {SETUP_COPY.steps.services.action}
          </ButtonFace>
        </div>

        <div className={SETUP_STAGE}>
          <div className="grid grid-cols-3 gap-2.5">
            {TILES.map((key) => (
              <span className={TILE} key={key} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
