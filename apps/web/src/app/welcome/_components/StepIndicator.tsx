import cn from '@/lib/cn';

/** The capsule, the same in the shell (`StepIndicatorShell`) and the page */
const PILL =
  'inline-flex h-6 items-center justify-self-center rounded-full bg-white/5 px-2 shadow-[inset_0_0.5px_0.5px_0_rgb(255_255_255/0.06),inset_0_0_0_1px_rgb(255_255_255/0.08)] backdrop-blur-md sm:px-2.5 md:h-7 md:px-3';
const MARKS = 'flex items-center gap-1.5 md:gap-1.5';
const MARK =
  'block h-1.5 w-2 rounded-full transition-[scale,background-color] duration-200 ease-out md:h-1 md:w-[18px]';
const CURRENT = 'scale-x-125 bg-white';
const DONE = 'bg-white/60';
const OPEN = 'bg-white/20';

/**
 * Glass pill step indicator matching prototype `.stepind`: one subtle capsule
 * centred in the top bar with dots/bars (active step solid white and wider,
 * completed white/60, remaining white/20). Assistive tech hears one element
 * ("Step 2 of 5").
 */
export default function StepIndicator({
  index,
  label,
  total,
}: Readonly<{ index: number; label: string; total: number }>) {
  return (
    <div
      aria-label={label}
      className={PILL}
      data-slot="welcome-steps"
      role="img"
    >
      <span className={MARKS}>
        {Array.from({ length: total }, (_, step) => {
          const markClass = cn(
            MARK,
            step === index ? CURRENT : step < index ? DONE : OPEN,
          );
          return <span className={markClass} key={step} />;
        })}
      </span>
    </div>
  );
}

/**
 * The capsule shows on the five steps, not the opening; there it keeps its
 * grid cell (unseen), so Later stays in the bar's last one
 */
const SHELL_PILL = cn(
  PILL,
  'invisible [html[data-welcome-step=history]_&]:visible [html[data-welcome-step=services]_&]:visible [html[data-welcome-step=username]_&]:visible [html[data-welcome-step=watched]_&]:visible [html[data-welcome-step=watching]_&]:visible',
);

/**
 * Each mark, in the steps' order, as the step on `<html>` draws it: current
 * on its own step, done on every later one. Literal, so Tailwind finds them.
 */
const SHELL_MARKS = [
  cn(
    MARK,
    OPEN,
    '[html[data-welcome-step=services]_&]:scale-x-125 [html[data-welcome-step=services]_&]:bg-white',
    '[html[data-welcome-step=watching]_&]:bg-white/60 [html[data-welcome-step=watched]_&]:bg-white/60 [html[data-welcome-step=username]_&]:bg-white/60 [html[data-welcome-step=history]_&]:bg-white/60',
  ),
  cn(
    MARK,
    OPEN,
    '[html[data-welcome-step=watching]_&]:scale-x-125 [html[data-welcome-step=watching]_&]:bg-white',
    '[html[data-welcome-step=watched]_&]:bg-white/60 [html[data-welcome-step=username]_&]:bg-white/60 [html[data-welcome-step=history]_&]:bg-white/60',
  ),
  cn(
    MARK,
    OPEN,
    '[html[data-welcome-step=watched]_&]:scale-x-125 [html[data-welcome-step=watched]_&]:bg-white',
    '[html[data-welcome-step=username]_&]:bg-white/60 [html[data-welcome-step=history]_&]:bg-white/60',
  ),
  cn(
    MARK,
    OPEN,
    '[html[data-welcome-step=username]_&]:scale-x-125 [html[data-welcome-step=username]_&]:bg-white',
    '[html[data-welcome-step=history]_&]:bg-white/60',
  ),
  cn(
    MARK,
    OPEN,
    '[html[data-welcome-step=history]_&]:scale-x-125 [html[data-welcome-step=history]_&]:bg-white',
  ),
] as const;

/**
 * The indicator in the static shell, before the step is known to React: the
 * same capsule and marks, the step read from `<html>` (`applyWelcomeStep`)
 */
export function StepIndicatorShell() {
  return (
    <div
      aria-hidden="true"
      className={SHELL_PILL}
      data-placeholder="welcome-steps"
    >
      <span className={MARKS}>
        {SHELL_MARKS.map((markClass) => (
          <span className={markClass} key={markClass} />
        ))}
      </span>
    </div>
  );
}
