import type { MouseEvent, ReactNode } from 'react';

import { FILL_BEFORE } from '@/components/motion/fillBefore';
import ChoiceButton from '@/components/ui/button/ChoiceButton';
import cn from '@/lib/cn';

import {
  BINGE_CONTROLS,
  EACH_NIGHT_LABEL,
  EACH_NIGHT_NOTE,
  NIGHTS_LABEL,
} from './layout';
import {
  NIGHTS_OPTIONS,
  type NightsMode,
  PER_NIGHT_OPTIONS,
  type PerNight,
  perNightLabel,
} from './plan';

/**
 * One option of a switch (the placeholder draws it as a face): the
 * group's width shared out; under 390px (and again under 360) a step
 * smaller with less padding, so Nights fits a 320px screen. Pressed
 * again and again, so its target reaches 2px into each 4px gap and 4px to
 * the group's edge, the neighbours' targets meeting without overlap. The
 * chosen fill is its `::before`, so it glides to the next option chosen
 * (`ChoiceButton`).
 */
export const BINGE_OPTION = `${FILL_BEFORE} h-9 cursor-pointer after:absolute after:-inset-x-0.5 after:-inset-y-1 rounded-8 px-1.5 text-center text-body-sm font-medium max-[389px]:px-1 max-[389px]:text-[13px] max-[359px]:px-0.5 max-[359px]:text-[12px] whitespace-nowrap text-white/60 tabular-nums transition-colors duration-150 hover:text-white aria-pressed:text-white aria-pressed:before:bg-white/16`;

/** An Each night option: its count over where it lands, 48px tall */
export const BINGE_PACE_OPTION = cn(
  BINGE_OPTION,
  'flex h-12 flex-col items-center justify-center leading-[18px]',
);

/** "Mar ’27" under a pace: dimmer, brighter on the chosen one */
export const BINGE_PACE_LANDING =
  'text-[11px]/[14px] font-normal text-white/60 group-aria-pressed:text-white/80';

/** One labelled switch: its label (and a note), then the segmented group */
export function ControlRow({
  children,
  label,
  note,
}: Readonly<{ children: ReactNode; label: string; note?: string }>) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-meta text-white/60">
        {label}
        {note ? ` ${note}` : null}
      </span>
      <div
        aria-label={label}
        className="grid w-full auto-cols-fr grid-flow-col gap-1 rounded-12 bg-white/6 p-1"
        role="group"
      >
        {children}
      </div>
    </div>
  );
}

/**
 * Each night (1 to 4 episodes, each with where it would land) and Nights
 * (every night, weeknights, weekends)
 */
export default function BingeControls({
  landings,
  mode,
  onMode,
  onPerNight,
  perNight,
}: Readonly<{
  /** where each pace lands, "Mar ’27", by its place in `PER_NIGHT_OPTIONS`; hidden until the viewer's day is known */
  landings: ReadonlyArray<string> | null;
  mode: NightsMode;
  onMode: (mode: NightsMode) => void;
  onPerNight: (count: PerNight) => void;
  perNight: PerNight;
}>) {
  const choosePerNight = (event: MouseEvent<HTMLButtonElement>) =>
    onPerNight(Number(event.currentTarget.value) as PerNight);
  const chooseMode = (event: MouseEvent<HTMLButtonElement>) =>
    onMode(event.currentTarget.value as NightsMode);
  return (
    <div className={BINGE_CONTROLS}>
      <ControlRow label={EACH_NIGHT_LABEL} note={EACH_NIGHT_NOTE}>
        {PER_NIGHT_OPTIONS.map((count, index) => {
          const chosen = count === perNight;
          const landing = landings?.[index];
          const pace = cn('group', BINGE_PACE_OPTION);
          return (
            <ChoiceButton
              aria-pressed={chosen}
              className={pace}
              key={count}
              on={chosen}
              onClick={choosePerNight}
              value={count}
            >
              {perNightLabel(count)}
              {landing ? (
                <small className={BINGE_PACE_LANDING}>
                  <span className="sr-only">, done </span>
                  {landing}
                </small>
              ) : (
                // keeps the line until the viewer's day is known
                <small aria-hidden className={BINGE_PACE_LANDING}>
                  {' '}
                </small>
              )}
            </ChoiceButton>
          );
        })}
      </ControlRow>
      <ControlRow label={NIGHTS_LABEL}>
        {NIGHTS_OPTIONS.map((option) => {
          const chosen = option.mode === mode;
          return (
            <ChoiceButton
              aria-pressed={chosen}
              className={BINGE_OPTION}
              key={option.mode}
              on={chosen}
              onClick={chooseMode}
              value={option.mode}
            >
              {option.label}
            </ChoiceButton>
          );
        })}
      </ControlRow>
    </div>
  );
}
