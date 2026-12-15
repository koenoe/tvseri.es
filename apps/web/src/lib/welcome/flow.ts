import {
  CONNECTION_SERVICES,
  type ConnectionService,
  isManualSync,
  type SetupPart,
  type WatchProvider,
} from '@tvseri.es/schemas';
import { connectionServiceOf } from '@tvseri.es/utils';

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

/** Offered first, after the picked services that sync: three fit on screen */
const LEAD: ReadonlyArray<ConnectionService> = ['netflix', 'prime', 'hbomax'];
const VISIBLE_AT_REST = 3;

/**
 * The Bring in the rest cards: the picked services that sync first, filled out
 * by Netflix, Prime Video and HBO Max. Three cards show at rest so the step
 * fits cleanly on screen; the remaining services (any additional picked ones
 * first) sit behind "More services · n". Disney+ syncs only by hand
 * (`MANUAL_SYNC_SERVICES`), so it is never offered here.
 */
export function connectOrder(
  picked: ReadonlyArray<Pick<WatchProvider, 'id' | 'name'>>,
): Readonly<{
  lead: ReadonlyArray<ConnectionService>;
  more: ReadonlyArray<ConnectionService>;
}> {
  const syncs = (
    service: ConnectionService | null,
  ): service is ConnectionService => service !== null && !isManualSync(service);
  const mine = picked.map(connectionServiceOf).filter(syncs);
  const ordered = [
    ...new Set([...mine, ...LEAD, ...CONNECTION_SERVICES.filter(syncs)]),
  ];
  const lead = ordered.slice(0, VISIBLE_AT_REST);
  const more = ordered.slice(VISIBLE_AT_REST);
  if (more.length === 1) {
    return { lead: ordered, more: [] };
  }
  return { lead, more };
}
