import Image from 'next/image';

import { POSTER_LIFT_MOVE } from '@/components/motion/posterLift';
import { bingeGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';

import type { CalendarDayModel } from '../_lib/calendarModel';
import { COUNT_BADGE, HELD, HELD_BADGE, MARK_FILL } from './calendarStyles';

/** A day's posters: 46 × 69 in its cell (desktop only: a phone shows marks) */
const STACK = 'absolute top-[30px] left-1/2 -ml-[23px] block h-[69px] w-[46px]';

const POSTER =
  'absolute inset-0 size-full rounded-6 bg-white/8 object-cover image-outline';

/**
 * The cards behind the lead lean out to the right; on hover they fan
 * further and the lead lifts, on the DeckFan spring's curve but in 150ms:
 * the pointer crosses a month of cells, so the fan answers rather than
 * plays (a CSS transition, so it retargets when the pointer moves on).
 */
const MOVE = POSTER_LIFT_MOVE;

const BEHIND = [
  cn(
    'z-2 translate-x-[9px] translate-y-[3px] rotate-7 brightness-70 group-hover/cell:translate-x-[15px] group-hover/cell:translate-y-px group-hover/cell:rotate-11',
    MOVE,
  ),
  cn(
    'z-1 translate-x-4 translate-y-1.5 rotate-13 brightness-50 group-hover/cell:translate-x-[26px] group-hover/cell:translate-y-[3px] group-hover/cell:rotate-19',
    MOVE,
  ),
] as const;

/** A blank card for a show behind the lead that has no poster */
const BLANK = ['bg-white/18', 'bg-white/10'] as const;

const LEAD = cn(
  'absolute inset-0 z-3 block group-hover/cell:-translate-y-[3px] group-hover/cell:scale-104',
  MOVE,
);

/** The lead casts the stack's shadow */
const LEAD_POSTER = cn(POSTER, 'shadow-[0_8px_16px_-8px_rgb(0_0_0/0.9)]');

/** The lead's mark on its corner, cut out of the poster by a ground-coloured edge */
const MARK = {
  finale: cn('bg-ground-deep', MARK_FILL.finale),
  premiere: MARK_FILL.premiere,
} as const;

const MARK_BOX =
  'absolute -top-1 -left-1 z-4 size-2.5 rounded-full ring-2 ring-ground-deep';

const COUNT = cn('absolute -top-1.5 -right-3.5 z-4 tabular-nums', COUNT_BADGE);

/** A held lead's glyph on its foot corner, clear of ×N on the top one */
const HELD_MARKER = cn('absolute -right-[7px] -bottom-1.5 z-4', HELD_BADGE);

/**
 * Past days and the outside rows fade their pictures as one group, so the
 * fanned cards don't show through the lead. ×N and the held glyph stay out
 * of the group (and out of the grey) and step down to white/60 instead
 * (about 7:1 on their ground): opacity would take them under 4.5:1.
 */
const FADE = { outside: 'opacity-35', past: 'opacity-40' } as const;

const PICTURES = 'absolute inset-0';

/**
 * One poster per day: the lead show on top, up to two cards behind it (the
 * next shows; a blank for one without a poster), the lead's premiere
 * dot or finale ring, and ×N for every episode that day. A held episode's
 * card is grey (`HELD`), and a held lead carries the binge glyph. Decorative:
 * the cell's name says it all in words.
 */
export default function PosterStack({
  day,
  fade,
}: Readonly<{ day: CalendarDayModel; fade: keyof typeof FADE | null }>) {
  const markClass = day.mark ? cn(MARK_BOX, MARK[day.mark]) : null;
  const picturesClass = cn(PICTURES, fade && FADE[fade]);
  const countClass = cn(COUNT, fade && 'text-white/60');
  const heldClass = cn(HELD_MARKER, fade && 'text-white/60');
  const leadClass = cn(LEAD, day.leadHeld && HELD);
  return (
    <span aria-hidden="true" className={STACK}>
      <span className={picturesClass}>
        {day.behind
          .map((src, index) => {
            const place = cn(
              BEHIND[index] ?? BEHIND[1],
              day.behindHeld[index] && HELD,
            );
            const key = `behind-${index}`;
            if (src === null) {
              const blank = cn(
                'absolute inset-0 rounded-6',
                BLANK[index] ?? BLANK[1],
                place,
              );
              return <span className={blank} key={key} />;
            }
            const poster = cn(POSTER, place);
            return (
              <Image
                alt=""
                className={poster}
                height={69}
                key={key}
                src={src}
                width={46}
              />
            );
          })
          .reverse()}
        <span className={leadClass}>
          {day.lead.posterImage ? (
            <Image
              alt=""
              className={LEAD_POSTER}
              height={69}
              src={day.lead.posterImage}
              width={46}
            />
          ) : (
            <span className={POSTER} />
          )}
        </span>
        {markClass ? <span className={markClass} /> : null}
      </span>
      {day.episodes > 1 ? (
        <span className={countClass}>×{day.episodes}</span>
      ) : null}
      {day.leadHeld ? (
        <span className={heldClass}>
          <Icon glyph={bingeGlyph} size={11} />
        </span>
      ) : null}
    </span>
  );
}
