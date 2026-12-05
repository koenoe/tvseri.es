import type { Context } from 'hono';
import * as v from 'valibot';

import { readWriteState } from '@/lib/writeState';

/**
 * `?include=state` on a viewer's watched, list or prefs write: its answer
 * gains `state` (`WriteState`), the touched shows as they are after it.
 * Asked for, as it costs reads the web's writes don't need.
 */
export const WriteStateQuerySchema = v.object({
  include: v.optional(v.literal('state')),
});

export type WriteTarget = Readonly<{
  /** `include=state` asked for */
  include: 'state' | undefined;
  /** The shows the write touched */
  seriesIds: ReadonlyArray<number>;
  userId: string;
}>;

/**
 * A viewer's write answer: its body as always, or with `include=state` its
 * fields (a list as `items`) and `state`, the touched shows after it
 * (`readWriteState`)
 */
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
