import 'server-only';

import type { AppSetup } from '@tvseri.es/schemas';

import { ApiError } from '@/lib/api/client';
import { isNewAccount } from '@/lib/profile/isNewAccount';

import { readSetup } from './account';
import { setupAnswer } from './setup';

/**
 * Finish setting up for the signed-in viewer, worded (`setupAnswer`): the
 * web's row on Home and the profile, Home's empty states and the account
 * menu's item. An account past its first 30 days reads nothing (the API
 * hides it then too). Quiet by design: a failed or broken read draws no
 * row, never a failed state, so what sits under it still draws.
 */
export async function viewerSetup(
  accessToken: string,
  createdAt: string,
): Promise<AppSetup | null> {
  if (!isNewAccount(createdAt, Date.now())) {
    return null;
  }
  try {
    return setupAnswer(await readSetup(accessToken));
  } catch (error) {
    if (error instanceof ApiError) {
      return null;
    }
    throw error;
  }
}
