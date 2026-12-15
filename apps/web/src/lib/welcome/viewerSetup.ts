import 'server-only';

import type { AppSetup } from '@tvseri.es/schemas';

import { ApiError } from '@/lib/api/client';

import { readSetup } from './account';
import { resolveSetupAnswer } from './setupPreview';

/**
 * Finish setting up for the signed-in viewer, worded (`setupAnswer`): the
 * web's card on Home and the profile, and Home's empty states. Open for every
 * member without connected apps until done or dismissed (the API decides
 * `hidden`). Quiet by design: a failed or broken read draws no card, never a
 * failed state, so what sits under it still draws.
 */
export async function viewerSetup(
  accessToken: string,
  handle?: string | null,
): Promise<AppSetup | null> {
  try {
    const status = await readSetup(accessToken);
    return await resolveSetupAnswer(status, handle);
  } catch (error) {
    if (error instanceof ApiError) {
      return null;
    }
    throw error;
  }
}
