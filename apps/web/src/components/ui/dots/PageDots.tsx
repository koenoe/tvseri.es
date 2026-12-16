'use client';

import {
  type CSSProperties,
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
  DOTS_STRIP,
  PAGE_DOTS_ATTRIBUTE,
  PILL_BOX,
  PILL_PX,
  ROW_PAD_PX,
} from './dotStyles';
import {
  DOT_WINDOW,
  dotsWidth,
  dotWindow,
  slotStart,
  stepTo,
} from './dotWindow';
import useDotsPointer from './useDotsPointer';

type Props = Readonly<{
  current: number;
  /** The pill's fill (the spotlight's countdown); solid without one */
  fill?: ReactNode;
  /** What pressing the pill or Space does, for screen readers ("Press Space to pause the slideshow") */
  hint?: string;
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
  /**
   * Which side of the dots the title opens on: above them (a row at its
   * box's foot), or below them (a row at the top of a card that clips what
   * leaves it: Did you know's). Below, a long title wraps to stay inside the
   * card: the card is a size container (`@container`) and sets
   * `--tip-card-inset`, the row's right inset plus the margin the title
   * keeps from the card's left edge.
   */
  tipSide?: 'above' | 'below';
  /** Each dot's title, by the dot on hover (fine pointers) or keyboard focus */
  titles: ReadonlyArray<string>;
}>;

/** The window slides and the dots fade and resize together, on the compositor */
// The dots keep the curve they shipped with, not the app's ease-out: the
// owner prefers this grow as it was (an override, on purpose)
const MOVE = 'duration-300 ease-[cubic-bezier(0,0,0.2,1)]';

const ROW = cn(
  'group/dots tip-group cursor-pointer touch-pan-y select-none [-webkit-tap-highlight-color:transparent]',
  DOTS_ROW,
);

const STRIP = cn(DOTS_STRIP, 'transition-[translate]', MOVE);

/** A dot turning into the pill (or back) grows into it, as the spotlight's always did */
const SHIFT = cn('transition-[width,scale,opacity,background-color]', MOVE);

const DOT = cn(DOT_BOX, SHIFT);

const PILL = cn(PILL_BOX, SHIFT, 'bg-white/28');

const SOLID_FILL = (
  <i
    className="absolute inset-0 block rounded-full bg-white"
    data-fill="solid"
  />
);

/**
 * The title by the hovered dot: hovering the row waits a moment before it
 * shows (`tip-group`); from dot to dot it moves at once. Keyboard focus
 * shows it at once.
 */
const TIP = cn(
  'pointer-events-none invisible absolute whitespace-nowrap rounded-8 bg-[rgb(15_20_20/0.55)] px-2.5 py-1 text-caption text-white opacity-0 transition-[opacity,visibility] duration-150 group-focus-visible/dots:visible group-focus-visible/dots:opacity-100 pointer-fine:group-hover/dots:visible pointer-fine:group-hover/dots:opacity-100 pointer-fine:group-hover/dots:tip-wait group-focus-visible/dots:delay-0',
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

/** 12px clear of the drawn dots, either side of the row's middle */
const TIP_SIDE = {
  above: 'bottom-[calc(50%+12px)]',
  below:
    'top-[calc(50%+12px)] w-max whitespace-normal max-w-[calc(100cqw_-_var(--tip-card-inset,0px)_-_var(--tip-end-inset))]',
} as const;

const WINDOW_STYLE = {
  width: `${dotsWidth(DOT_WINDOW) + 2 * ROW_PAD_PX}px`,
} as const;

/**
 * Page dots, Apple TV's. The row is one control, as UIPageControl is: one
 * 44px-tall target (no small targets side by side), a press goes to the nearest
 * dot, a drag scrubs (`useDotsPointer`). For the keyboard and screen readers it
 * is the APG slider: one tab stop, the arrows, Home and End move it, Space or
 * Enter presses the pill. Past `DOT_WINDOW` dots only a window of them shows
 * (`dotWindow`); the row slides and the dots fade and scale (compositor only;
 * reduced motion makes it instant). Placement and any live announcement are the
 * caller's.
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
  tipSide = 'above',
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
  const stripStyle =
    count > DOT_WINDOW ? { translate: `${-before}px 0` } : undefined;
  const tipAt = pointer.hover ?? current;
  const tipLeft = slotStart(tipAt, current) - before + ROW_PAD_PX;
  const tipWidth = tipAt === current ? PILL_PX : DOT_PX;
  const tipClass = cn(TIP_AT[tipAlign], TIP_SIDE[tipSide]);
  const rowWidth = dotsWidth(count) + 2 * ROW_PAD_PX;
  const rowStyle = {
    ...(count > DOT_WINDOW ? WINDOW_STYLE : {}),
    '--tip-end': `${tipLeft + tipWidth}px`,
    '--tip-end-inset': `${rowWidth - tipLeft - tipWidth}px`,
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
          if (index === current) {
            return (
              <span
                className={PILL}
                data-current=""
                data-index={index}
                key={index}
              >
                {fill}
              </span>
            );
          }
          const size = view.sizes[index] ?? 0;
          const classes = cn(
            DOT,
            size === 0 && 'opacity-0',
            index === pointer.hover ? 'bg-white/60' : 'bg-white/36',
          );
          // a dot outside the window waits at the smallest size
          const style = { scale: String(Math.max(size, 4) / DOT_PX) } as const;
          return (
            <span
              className={classes}
              data-index={index}
              key={index}
              style={style}
            />
          );
        })}
      </span>
      <span aria-hidden="true" className={tipClass}>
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
