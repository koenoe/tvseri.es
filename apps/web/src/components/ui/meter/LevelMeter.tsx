import type { ReturnConfidence, TasteLevel } from '@tvseri.es/schemas';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import { LEVELS, levelStep } from '@/lib/circle/levels';
import cn from '@/lib/cn';

type MeterLook = Readonly<{
  /** The meter's box: its height and the gap between steps */
  box: string;
  /** One step's width and corners */
  step: string;
  /** The steps' heights, rising; the last may stand above the box */
  heights: ReadonlyArray<string>;
}>;

/** Each place's size, as the board draws it */
const LOOKS = {
  /** The match card on someone's profile */
  card: {
    box: 'h-[18px] gap-1',
    heights: ['h-2.5', 'h-3', 'h-3.5', 'h-4', 'h-[18px]', 'h-5'],
    step: 'w-2.5 rounded-[1.5px]',
  },
  /** The overview's From your circle chip */
  chip: {
    box: 'h-[9px] gap-[1.5px]',
    heights: ['h-[5px]', 'h-1.5', 'h-[7px]', 'h-2', 'h-[9px]', 'h-2.5'],
    step: 'w-[3px] rounded-[1.5px]',
  },
  /** An estimate's confidence: the chip's steps, three of them */
  confidence: {
    box: 'h-[9px] gap-[1.5px]',
    heights: ['h-[5px]', 'h-[7px]', 'h-[9px]'],
    step: 'w-[3px] rounded-[1.5px]',
  },
  /** Your Circle's rows, before the level word */
  row: {
    box: 'h-3 gap-0.5',
    heights: ['h-[7px]', 'h-2', 'h-[9px]', 'h-[11px]', 'h-3', 'h-[13px]'],
    step: 'w-1 rounded-[1.5px]',
  },
} as const satisfies Record<string, MeterLook>;

/** Unlit steps: white/14 on the ground, lit ones are the level's colour */
const UNLIT = 'bg-white/14';

/**
 * A confidence is drawn in its line's own colour, lit and at 14%: white on
 * the dark pages, the Remote's ink on its white panel
 */
const CONFIDENCE_LIT = 'bg-current';
const CONFIDENCE_UNLIT = 'bg-current/14';

const CONFIDENCE_STEPS: Readonly<Record<ReturnConfidence, number>> = {
  high: 3,
  low: 1,
  medium: 2,
};

type Props =
  | Readonly<{
      level: TasteLevel | null | 'ghost';
      size: Exclude<keyof typeof LOOKS, 'confidence'>;
    }>
  /** "Next season, probably": how sure the estimate is; null, none to give */
  | Readonly<{ confidence: ReturnConfidence | null }>;

/** The steps lit, and their fills */
function paintOf(props: Props) {
  if ('confidence' in props) {
    return {
      fill: CONFIDENCE_LIT,
      lit: props.confidence ? CONFIDENCE_STEPS[props.confidence] : 0,
      look: LOOKS.confidence,
      off: CONFIDENCE_UNLIT,
    };
  }
  const { level, size } = props;
  const ghost = level === 'ghost';
  return {
    fill: level && !ghost ? LEVELS[level].dot : UNLIT,
    lit: ghost ? 0 : levelStep(level),
    look: LOOKS[size],
    off: ghost ? GHOST_FILL : UNLIT,
  };
}

/**
 * Rising steps, lit up to a level. The compatibility level: six, lit in
 * its colour, none without a level; `ghost`, its placeholder: every step in
 * the ghost fill, so a ghost line is the real line's shape. An estimate's
 * confidence: three, in the line's colour, none lit without an estimate. A picture only: the word beside
 * it (or the link's name) carries the meaning, so it is hidden from
 * assistive tech.
 */
export default function LevelMeter(props: Props) {
  const { fill, lit, look, off } = paintOf(props);
  const box = cn('inline-flex shrink-0 items-end', look.box);
  return (
    <span aria-hidden="true" className={box}>
      {look.heights.map((height, index) => {
        const on = index < lit;
        const step = cn('block', look.step, height, on ? fill : off);
        return (
          <i className={step} data-lit={on ? '' : undefined} key={height} />
        );
      })}
    </span>
  );
}
