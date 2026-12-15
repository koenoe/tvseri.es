import 'server-only';

import { SetupStatusSchema, type WelcomeUpdate } from '@tvseri.es/schemas';
import * as v from 'valibot';

import type { ViewerContext } from '@/auth/viewerContext';
import { apiFailure } from '@/lib/actions/apiFailure';
import { type ActionResult, okResult } from '@/lib/actions/result';
import { apiFetch } from '@/lib/api/client';

/** Where the member's setup stands (`GET /me/setup`): private, never cached */
export const readSetup = (accessToken: string) =>
  apiFetch('/me/setup', { accessToken, schema: SetupStatusSchema });

const WelcomeStampsSchema = v.object({
  usernameChosenAt: v.optional(v.number()),
  welcomeDismissedAt: v.optional(v.number()),
  welcomeSeenAt: v.optional(v.number()),
});

/**
 * `PUT /me/welcome`: what the member just did in the welcome (it opened;
 * they kept the generated username). The API stamps the time, once.
 */
export async function stampWelcomeFor(
  ctx: Pick<ViewerContext, 'accessToken'>,
  update: WelcomeUpdate,
): Promise<ActionResult<v.InferOutput<typeof WelcomeStampsSchema>>> {
  try {
    return okResult(
      await apiFetch('/me/welcome', {
        accessToken: ctx.accessToken,
        body: update,
        method: 'PUT',
        schema: WelcomeStampsSchema,
      }),
    );
  } catch (error) {
    return apiFailure('settings', error);
  }
}
