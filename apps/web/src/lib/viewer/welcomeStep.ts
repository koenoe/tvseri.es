/**
 * `data-welcome-step` on `<html>` for `/welcome`: the step `?step=` opens,
 * else `intro`, so the welcome's shell shows that step's placeholder
 * (`WelcomeSkeleton`) before the first paint. Only the welcome's own document
 * carries it (`welcomeStepScript`, in its page), not every page's pre-paint
 * script; a client navigation there sets it from `RouteHints`.
 * Self-contained: the script is this function's source (`.toString()`).
 */
export function applyWelcomeStep(
  root: Pick<HTMLElement, 'setAttribute'>,
  search: string,
): void {
  const step =
    /[?&]step=(services|watching|watched|username|history)(?:&|$)/.exec(search);
  root.setAttribute('data-welcome-step', step ? (step[1] as string) : 'intro');
}

export const welcomeStepScript = `(${applyWelcomeStep})(document.documentElement,location.search)`;
