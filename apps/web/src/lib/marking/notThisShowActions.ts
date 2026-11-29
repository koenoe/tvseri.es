'use server';

import {
  ForgetNotThisShowInputSchema,
  type NotThisShow,
  NotThisShowInputSchema,
  type NotThisShowList,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { getViewer } from '@/auth/viewer';
import { apiFailure } from '@/lib/actions/apiFailure';
import { type ActionResult, actionError, okResult } from '@/lib/actions/result';
import { apiFetch } from '@/lib/api/client';
import { showLabel } from '@/lib/series/showLabel';

/**
 * Not this show (HS States 4): the viewer says a service's title is not
 * the show a sync matched it to, so that service's later syncs skip the
 * match. Remembered per service, kept across a Disconnect.
 */

const PATH = '/me/connections/:service/not-this-show';

/**
 * Remember it: the titles it remembered (`title` is what Forget names) and
 * the show as the toast names it ("Task (2025)"). `not-found` when no
 * title of that service is known for the show.
 */
export async function rememberNotThisShow(
  input: unknown,
): Promise<
  ActionResult<Readonly<{ items: ReadonlyArray<NotThisShow>; show: string }>>
> {
  const parsed = v.safeParse(NotThisShowInputSchema, input);
  if (!parsed.success) {
    return actionError('invalid');
  }
  const viewer = await getViewer();
  if (!viewer) {
    return actionError('unauthenticated');
  }
  const { seriesId, service } = parsed.output;
  try {
    const [{ items }, show] = await Promise.all([
      apiFetch<NotThisShowList>(PATH, {
        accessToken: viewer.accessToken,
        body: { seriesId },
        method: 'POST',
        params: { service },
      }),
      showLabel(seriesId),
    ]);
    return okResult({ items, show });
  } catch (error) {
    return apiFailure(service, error);
  }
}

/** Forget one: the next sync may match that title again */
export async function forgetNotThisShow(input: unknown): Promise<ActionResult> {
  const parsed = v.safeParse(ForgetNotThisShowInputSchema, input);
  if (!parsed.success) {
    return actionError('invalid');
  }
  const viewer = await getViewer();
  if (!viewer) {
    return actionError('unauthenticated');
  }
  const { seriesId, service, title } = parsed.output;
  try {
    await apiFetch(PATH, {
      accessToken: viewer.accessToken,
      method: 'DELETE',
      params: { service },
      query: { seriesId: String(seriesId), title },
    });
  } catch (error) {
    return apiFailure(service, error);
  }
  return okResult(undefined);
}
