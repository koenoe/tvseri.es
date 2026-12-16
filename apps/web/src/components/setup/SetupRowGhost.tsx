import { SETUP_PARTS, type SetupPart } from '@tvseri.es/schemas';

import { ButtonFace, PULSE, TextGhost } from '@/components/ui/ghost/ghosts';
import { arrowRightGlyph } from '@/components/ui/icon/glyphs';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { fill, SETUP_COPY } from '@/lib/welcome/copy';

import {
  SETUP_BAR,
  SETUP_BARS,
  SETUP_BODY,
  SETUP_CARD,
  SETUP_COPY_WRAP,
  SETUP_COUNT,
  SETUP_EYEBROW,
  SETUP_HEADING,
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
const TILES = [0, 1, 2, 3, 4, 5] as const;
const TILE = cn('size-12 rounded-[13px] md:size-15 md:rounded-16', GHOST_FILL);
/** "0 of 5 done": one digit like any count's, tabular */
const COUNT = fill(SETUP_COPY.doneLabel, {
  done: 0,
  total: SETUP_PARTS.length,
});

/** Each step's words show on its own step (`data-setup` names the next one) */
const ON_STEP: Readonly<Record<SetupPart, string>> = {
  history: 'hidden [html[data-setup=history]_&]:flex',
  services: 'hidden [html[data-setup=services]_&]:flex',
  username: 'hidden [html[data-setup=username]_&]:flex',
  watched: 'hidden [html[data-setup=watched]_&]:flex',
  watching: 'hidden [html[data-setup=watching]_&]:flex',
};
const CTA_ON_STEP: Readonly<Record<SetupPart, string>> = {
  history: 'hidden [html[data-setup=history]_&]:inline-flex',
  services: 'hidden [html[data-setup=services]_&]:inline-flex',
  username: 'hidden [html[data-setup=username]_&]:inline-flex',
  watched: 'hidden [html[data-setup=watched]_&]:inline-flex',
  watching: 'hidden [html[data-setup=watching]_&]:inline-flex',
};
const CTA =
  'mt-0.5 w-full justify-center font-semibold @[680px]:w-auto @[680px]:justify-start';

/**
 * The card before it streams in, on its own `SETUP_CARD` box: the eyebrow
 * (its title, the count and five bars), the next step's heading and body in
 * their words, unseen, so they wrap where the card's will at every width,
 * its button, and one stage for every step (a 3×2 tile grid, the services
 * step's; the stage's `min-h` gives every step's preview the same height,
 * and it is hidden where the card's is).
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
            <TextGhost as="span" className={SETUP_COUNT}>
              {COUNT}
            </TextGhost>
            <span className={SETUP_BARS}>
              {SETUP_PARTS.map((part) => (
                <span className={BAR} key={part} />
              ))}
            </span>
          </div>

          {SETUP_PARTS.map((part) => {
            const words = SETUP_COPY.steps[part];
            const copyClass = cn(SETUP_COPY_WRAP, ON_STEP[part]);
            return (
              <div className={copyClass} key={part}>
                <TextGhost as="div" className={SETUP_HEADING}>
                  {words.heading}
                </TextGhost>
                <TextGhost className={SETUP_BODY}>{words.body}</TextGhost>
              </div>
            );
          })}

          {SETUP_PARTS.map((part) => {
            const ctaClass = cn(CTA, CTA_ON_STEP[part]);
            return (
              <ButtonFace
                className={ctaClass}
                key={part}
                size="md"
                trailingIcon={arrowRightGlyph}
                variant="primary"
              >
                {SETUP_COPY.steps[part].action}
              </ButtonFace>
            );
          })}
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
