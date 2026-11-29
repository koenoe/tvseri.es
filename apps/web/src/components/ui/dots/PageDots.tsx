'use client';

import {
  type CSSProperties,
  Fragment,
  type KeyboardEvent,
  type ReactNode,
  useId,
} from 'react';

import { GLASS } from '@/components/ui/glass/glass';
import cn from '@/lib/cn';

import {
  DOT_BOX,
  DOT_PX,
  DOTS_ROW,
  PAGE_DOTS_ATTRIBUTE,
  PILL_BOX,
  PILL_PX,
  ROW_PAD_PX,
} from './dotStyles';
import {
  DOT_WINDOW,
  dotLeft,
  dotsWidth,
  dotWindow,
  slotStart,
  stepTo,
  stripWidth,
} from './dotWindow';
import useDotsPointer from './useDotsPointer';

type Props = Readonly<{
  current: number;
  /** The pill's fill (the spotlight's countdown); solid without one */
  fill?: ReactNode;
  /** What pressing the pill or Space does, for screen readers ("Press Space to pause the slideshow") */
  hint?: string;
  /** The row's name ("Trending series") */
  label: string;
  /** Each dot's value text, by index; it says the position ("3 of 10: Andor") */
  labels: ReadonlyArray<string>;
  /** A dot is hovered (or a neighbour of the focused row): warm its picture, so a press shows it at once */
  onIntent: (index: number) => void;
  /** The pill is pressed, or Space or Enter (the spotlight's pause); without it, nothing happens */
  onPressCurrent?: () => void;
  onSelect: (index: number) => void;
  /**
   * Where the hovered dot's title stands: over its middle until md, then
   * right-aligned to it (a row centred on a phone, at the right edge from
   * md: the spotlight), always right-aligned (a row at its box's right
   * edge), or left-aligned to it until lg, then right-aligned (a row at its
   * box's left edge below lg and at its right edge from lg: Home's cards)
   */
  tipAlign?: 'responsive' | 'end' | 'start-until-lg';
  /** Each dot's title, over it on hover (fine pointers) or keyboard focus */
  titles: ReadonlyArray<string>;
}>;

/**
 * One step: the window slides, the pill moves to its dot, the dots between
 * make room and fade or resize, all together in 200ms on the sheet curve.
 * Every dot and the pill sit in their place by `translate` (drawn at their
 * own size, never resized), so a step runs on the compositor alone.
 */
const MOVE = 'duration-200 ease-sheet';

const ROW = cn(
  'group/dots tip-group cursor-pointer touch-pan-y select-none [-webkit-tap-highlight-color:transparent]',
  DOTS_ROW,
);

/** The dots' line, as long as all of them; each is placed on it */
const STRIP = cn('relative block h-2 shrink-0 transition-[translate]', MOVE);

const PLACED = 'absolute top-0 left-0';

const DOT = cn(
  DOT_BOX,
  PLACED,
  'transition-[translate,scale,opacity,background-color]',
  MOVE,
);

const PILL = cn(PILL_BOX, PLACED, 'bg-white/28 transition-[translate]', MOVE);

const SOLID_FILL = (
  <i
    className="absolute inset-0 block rounded-full bg-white"
    data-fill="solid"
  />
);

/**
 * The title over the hovered dot: hovering the row waits a moment before it
 * shows (`tip-group`); from dot to dot it moves at once. Keyboard focus
 * shows it at once.
 */
const TIP = cn(
  'pointer-events-none invisible absolute bottom-[calc(50%+12px)] whitespace-nowrap rounded-8 bg-[rgb(15_20_20/0.55)] px-2.5 py-1 text-caption text-white opacity-0 transition-[opacity,visibility] duration-150 group-focus-visible/dots:visible group-focus-visible/dots:opacity-100 pointer-fine:group-hover/dots:visible pointer-fine:group-hover/dots:opacity-100 pointer-fine:group-hover/dots:tip-wait group-focus-visible/dots:delay-0',
  GLASS,
);

const TIP_AT = {
  end: cn(TIP, 'left-(--tip-end) -translate-x-full'),
  responsive: cn(
    TIP,
    'left-(--tip-x) -translate-x-1/2 md:left-(--tip-end) md:-translate-x-full',
  ),
  'start-until-lg': cn(
    TIP,
    'left-(--tip-start) lg:left-(--tip-end) lg:-translate-x-full',
  ),
} as const;

/** The window's width: the pill, the other dots it shows and the row's padding */
const WINDOW_STYLE = {
  width: `${dotsWidth(DOT_WINDOW) + 2 * ROW_PAD_PX}px`,
} as const;

/**
 * Page dots, Apple TV's: 8px dots 8px apart, the current one a 24 × 8 pill
 * (solid, or the `fill` it is given: the spotlight's countdown). The row is
 * one control, as UIPageControl is: one 44px-tall target (no small targets
 * side by side), a press goes to the nearest dot, the pill's position calls
 * `onPressCurrent`, a drag scrubs (`useDotsPointer`). For the keyboard and
 * screen readers it is the APG slider: one tab stop, the arrows, Home and
 * End move it, Space or Enter presses the pill (`hint` says what that
 * does). Past `DOT_WINDOW` dots only a window of them shows, sliding with
 * the current one, its ends smaller where more lie beyond (`dotWindow`).
 * A step slides the pill to its dot, the window along and the dots between
 * aside (`MOVE`; reduced motion keeps the fades and drops the moves).
 * Placement and any live announcement are the caller's.
 */
export default function PageDots({
  current,
  fill = SOLID_FILL,
  hint,
  label,
  labels,
  onIntent,
  onPressCurrent,
  onSelect,
  tipAlign = 'end',
  titles,
}: Props) {
  const count = titles.length;
  const hintId = useId();
  const view = dotWindow(current, count);
  const pointer = useDotsPointer({
    count,
    current,
    first: view.first,
    onIntent,
    onPressCurrent,
    onSelect,
    sizes: view.sizes,
  });
  const before = slotStart(view.first, current);
  const stripStyle = {
    translate: count > DOT_WINDOW ? `${-before}px 0` : undefined,
    width: `${stripWidth(count)}px`,
  } as const;
  const pillStyle = { translate: `${slotStart(current, current)}px 0` };
  // the tip stands over the hovered dot, else the current one
  const tipAt = pointer.hover ?? current;
  const tipLeft = slotStart(tipAt, current) - before + ROW_PAD_PX;
  const tipWidth = tipAt === current ? PILL_PX : DOT_PX;
  const rowStyle = {
    ...(count > DOT_WINDOW ? WINDOW_STYLE : {}),
    '--tip-end': `${tipLeft + tipWidth}px`,
    '--tip-start': `${tipLeft}px`,
    '--tip-x': `${tipLeft + tipWidth / 2}px`,
  } as CSSProperties;

  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      onPressCurrent?.();
      return;
    }
    const next = stepTo(event.key, current, count);
    if (next === null) {
      return;
    }
    event.preventDefault();
    if (next !== current) {
      onSelect(next);
    }
  };
  const warmNeighbours = () => {
    if (current > 0) {
      onIntent(current - 1);
    }
    if (current < count - 1) {
      onIntent(current + 1);
    }
  };

  return (
    <div
      {...{ [PAGE_DOTS_ATTRIBUTE]: '' }}
      aria-describedby={hint ? hintId : undefined}
      aria-label={label}
      aria-orientation="horizontal"
      aria-valuemax={count}
      aria-valuemin={1}
      aria-valuenow={current + 1}
      aria-valuetext={labels[current]}
      className={ROW}
      onClick={pointer.onClick}
      onFocus={warmNeighbours}
      onKeyDown={key}
      onPointerCancel={pointer.onPointerCancel}
      onPointerDown={pointer.onPointerDown}
      onPointerLeave={pointer.onPointerLeave}
      onPointerMove={pointer.onPointerMove}
      onPointerUp={pointer.onPointerUp}
      role="slider"
      style={rowStyle}
      tabIndex={0}
    >
      <span className={STRIP} style={stripStyle}>
        {titles.map((_, index) => {
          const isCurrent = index === current;
          const size = view.sizes[index] ?? 0;
          const classes = cn(
            DOT,
            (size === 0 || isCurrent) && 'opacity-0',
            index === pointer.hover ? 'bg-white/60' : 'bg-white/36',
          );
          // a dot outside the window waits at the smallest size; the
          // current one waits under the pill
          const style = {
            scale: String(Math.max(size, 4) / DOT_PX),
            translate: `${dotLeft(index, current)}px 0`,
          } as const;
          return (
            <span
              className={classes}
              data-index={isCurrent ? undefined : index}
              key={index}
              style={style}
            />
          );
        })}
        <span
          className={PILL}
          data-current=""
          data-index={current}
          style={pillStyle}
        >
          {/* a new fill for each dot, as each step starts it over */}
          <Fragment key={current}>{fill}</Fragment>
        </span>
      </span>
      <span aria-hidden="true" className={TIP_AT[tipAlign]}>
        {titles[tipAt]}
      </span>
      {hint ? (
        <span className="sr-only" id={hintId}>
          {hint}
        </span>
      ) : null}
    </div>
  );
}
