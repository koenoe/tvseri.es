import type { Context } from 'hono';
import * as v from 'valibot';

import { readWriteState } from '@/lib/writeState';

/**
 * `?include=state` on a viewer's watched, list or prefs write, or on a
 * series' status read after one: its answer gains `state` (`WriteState`),
 * the touched shows as they are after it. Asked for, as it costs reads the
 * web's writes don't need.
 */
export const WriteStateQuerySchema = v.object({
  include: v.optional(v.literal('state')),
});

export type WriteTarget = Readonly<{
  include: 'state' | undefined;
  seriesIds: ReadonlyArray<number>;
  userId: string;
}>;

export const writeAnswer = async <T>(
  c: Context,
  body: T,
  status: 200 | 201,
  { include, seriesIds, userId }: WriteTarget,
): Promise<Response> => {
  if (!include) {
    return c.json(body, status);
  }
  const fields = Array.isArray(body) ? { items: body } : body;
  const state = await readWriteState(userId, seriesIds, Date.now());
  return c.json({ ...fields, state }, status);
};
