import type { MouseEvent, ReactNode } from 'react';
import { FILL_BEFORE } from '@/components/motion/fillBefore';
import ChoiceButton from '@/components/ui/button/ChoiceButton';
import cn from '@/lib/cn';
import {
  EACH_NIGHT_LABEL,
  EACH_NIGHT_NOTE,
  NIGHTS_LABEL,
} from '@/lib/home/bingeCopy';
import {
  NIGHTS_OPTIONS,
  type NightsMode,
  PER_NIGHT_OPTIONS,
  type PerNight,
  perNightLabel,
} from '@/lib/home/bingePlan';
import { BINGE_CONTROLS } from './layout';

/**
 * Under 390px (and again under 360) a step smaller with less padding, so Nights
 * fits a 320px screen; from xl a step smaller too, as the controls share the
 * row (`BINGE_CONTROLS`). Each step's line height is the type token's, which
 * the one-line, centred choices don't show. Pressed again and again, so its target reaches 2px into
 * each 4px gap and 4px to the group's edge, the neighbours' targets meeting
 * without overlap. The chosen fill is its `::before`, so it glides to the next
 * option chosen (`ChoiceButton`).
 */
export const BINGE_OPTION = `${FILL_BEFORE} h-9 xl:h-12 cursor-pointer after:absolute after:-inset-x-0.5 after:-inset-y-1 rounded-8 px-1.5 text-center text-body-sm xl:text-meta font-medium max-[389px]:px-1 max-[389px]:text-meta max-[359px]:px-0.5 max-[359px]:text-caption whitespace-nowrap text-white/60 tabular-nums transition-colors duration-150 hover:text-white aria-pressed:text-white aria-pressed:before:bg-white/16`;

export const BINGE_PACE_OPTION = cn(
  BINGE_OPTION,
  'flex h-12 flex-col items-center justify-center leading-[18px]',
);

export const BINGE_PACE_LANDING =
  'text-[11px]/[14px] font-normal text-white/60 group-aria-pressed:text-white/80';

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
