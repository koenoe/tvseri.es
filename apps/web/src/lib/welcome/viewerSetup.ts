import 'server-only';

import type { AppSetup } from '@tvseri.es/schemas';

import { ApiError } from '@/lib/api/client';
import { isNewAccount } from '@/lib/profile/isNewAccount';

import { readSetup } from './account';
import { nextSetupPart, setupAnswer } from './setup';
import { loadSetupPosters } from './setupPreview';

/**
 * Finish setting up for the signed-in viewer, worded (`setupAnswer`): the
 * web's card on Home and the profile, and Home's empty states. An account
 * past its first 30 days reads nothing (the API hides it then too). Quiet by
 * design: a failed or broken read draws no card, never a failed state, so
 * what sits under it still draws.
 */
export async function viewerSetup(
  accessToken: string,
  createdAt: string,
  handle?: string | null,
): Promise<AppSetup | null> {
  if (!isNewAccount(createdAt, Date.now())) {
    return null;
  }
  try {
    const status = await readSetup(accessToken);
    if (status.hidden) {
      return null;
    }
    const posters = await loadSetupPosters(nextSetupPart(status));
    return setupAnswer(status, { handle, posters });
  } catch (error) {
    if (error instanceof ApiError) {
      return null;
    }
    throw error;
  }
}
