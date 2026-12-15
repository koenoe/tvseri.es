import type { SetupPart } from '@tvseri.es/schemas';

import { toSafeReturnTo } from '@/auth/returnTo';

import { fill, WELCOME_COPY } from './copy';

/** Where the welcome is: its opening, or one of the flow's steps */
export type WelcomeStep = SetupPart | 'intro';

/** `?step=`: a step the flow has opens it directly; anything else, the opening */
export function stepOf(
  value: string | null | undefined,
  steps: ReadonlyArray<SetupPart>,
): WelcomeStep {
  return steps.find((step) => step === value) ?? 'intro';
}

/**
 * `?next=`: where Done and Set up later land, a path on this site (Home by
 * default), never the welcome again
 */
export function nextPathOf(value: string | null | undefined): string {
  const path = toSafeReturnTo(value);
  return /^\/welcome(?:[/?#]|$)/.test(path) ? '/' : path;
}

/**
 * The step's button says what it does, never "Next" (it read as the next
 * poster): Skip this step with nothing picked, Continue with n once picked,
 * Continue on the username, Done for now on the last step (Done once a
 * service connected).
 */
export function primaryAction({
  count,
  last,
  step,
}: Readonly<{ count: number; last: boolean; step: SetupPart }>): string {
  const { actions } = WELCOME_COPY;
  if (last) {
    return count > 0 ? actions.done : actions.doneForNow;
  }
  if (step === 'username') {
    return actions.continue;
  }
  return count > 0 ? fill(actions.continueWith, { n: count }) : actions.skip;
}
