'use server';

import {
  type ConnectionService,
  ConnectionServiceSchema,
  type ConnectionUnresolvedPage,
  ReviewCursorSchema,
  ReviewDismissInputSchema,
  ReviewResolveInputSchema,
  UNRESOLVED_GROUPS,
} from '@tvseri.es/schemas';
import { refresh } from 'next/cache';
import * as v from 'valibot';

import { getViewer } from '@/auth/viewer';
import { apiFailure } from '@/lib/actions/apiFailure';
import {
  type ActionError,
  type ActionResult,
  actionError,
  okResult,
} from '@/lib/actions/result';
import { unresolvedPage } from '@/lib/connections/review/loadUnresolved';
import {
  dismissFor,
  resolveFor,
  skipAllFor,
} from '@/lib/connections/review/reviewWrites';
import type {
  DismissOutcome,
  ResolveOutcome,
} from '@/lib/connections/review/serviceReview';

/**
 * A service card's review list, as the cookie's adapters over
 * `lib/connections/review/reviewWrites.ts`: each checks its input, then
 * the session; the card is refreshed when anything closed.
 */

/** Where a failure is logged */
const labelOf = (service: ConnectionService) => `${service}-review`;

/** A part-way failure's word (logged), or null */
const failureOf = (label: string, failed: unknown): ActionError | null =>
  failed === null ? null : apiFailure(label, failed).error;

/** Next page of the list ("Show more"); without a cursor, the first again */
export async function moreUnresolved(
  serviceInput: unknown,
  cursor: unknown,
): Promise<ActionResult<ConnectionUnresolvedPage>> {
  const service = v.safeParse(ConnectionServiceSchema, serviceInput);
  const parsed = v.safeParse(ReviewCursorSchema, cursor);
  if (!service.success || !parsed.success) {
    return actionError('invalid');
  }
  const viewer = await getViewer();
  if (!viewer) {
    return actionError('unauthenticated');
  }
  try {
    return okResult(
      await unresolvedPage(viewer, service.output, parsed.output),
    );
  } catch (error) {
    return apiFailure(labelOf(service.output), error);
  }
}

/**
 * A pick for one review item's entries (`resolveFor`). A failure part-way
 * still answers with what closed, and why it stopped.
 */
export async function resolveEntries(
  serviceInput: unknown,
  input: unknown,
): Promise<ActionResult<ResolveOutcome>> {
  const service = v.safeParse(ConnectionServiceSchema, serviceInput);
  const parsed = v.safeParse(ReviewResolveInputSchema, input);
  if (!service.success || !parsed.success) {
    return actionError('invalid');
  }
  const viewer = await getViewer();
  if (!viewer) {
    return actionError('unauthenticated');
  }
  const label = labelOf(service.output);
  try {
    const { closed, failed, open, written } = await resolveFor(
      viewer,
      service.output,
      parsed.output,
    );
    if (closed.length > 0) {
      refresh();
    }
    return okResult({
      closed,
      failed: failureOf(label, failed),
      open,
      written,
    });
  } catch (error) {
    return apiFailure(label, error);
  }
}

/** Skip: the entries leave the list, and later syncs never bring them back */
export async function dismissEntries(
  serviceInput: unknown,
  input: unknown,
): Promise<ActionResult<DismissOutcome>> {
  const service = v.safeParse(ConnectionServiceSchema, serviceInput);
  const parsed = v.safeParse(ReviewDismissInputSchema, input);
  if (!service.success || !parsed.success) {
    return actionError('invalid');
  }
  const viewer = await getViewer();
  if (!viewer) {
    return actionError('unauthenticated');
  }
  const label = labelOf(service.output);
  try {
    const { closed, failed } = await dismissFor(
      viewer,
      service.output,
      parsed.output.keys,
    );
    refresh();
    return okResult({ closed, failed: failureOf(label, failed) });
  } catch (error) {
    return apiFailure(label, error);
  }
}

/**
 * Skip all for one review group (Which series?, Not found or Looks
 * watched): its open entries closed for good on the server, the ones the
 * card hasn't loaded too; the refreshed card drops them.
 */
export async function skipAllEntries(
  serviceInput: unknown,
  groupInput: unknown,
): Promise<ActionResult<Readonly<{ closed: number }>>> {
  const service = v.safeParse(ConnectionServiceSchema, serviceInput);
  const group = v.safeParse(v.picklist(UNRESOLVED_GROUPS), groupInput);
  if (!service.success || !group.success) {
    return actionError('invalid');
  }
  const viewer = await getViewer();
  if (!viewer) {
    return actionError('unauthenticated');
  }
  try {
    const closed = await skipAllFor(viewer, service.output, group.output);
    refresh();
    return okResult({ closed });
  } catch (error) {
    return apiFailure(labelOf(service.output), error);
  }
}
