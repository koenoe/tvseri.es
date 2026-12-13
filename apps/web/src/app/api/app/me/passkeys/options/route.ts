import type { AppPasskeyCreation } from '@tvseri.es/schemas';

import { startPasskeyAddFor } from '@/lib/account/passkeys';

import { appError, appRoute } from '../../../_lib/appRoute';
import {
  passkeyCreationAnswer,
  passkeyRefusal,
} from '../../../_lib/settings/passkeysAnswer';

/**
 * `POST /api/app/me/passkeys/options`: an add's first step, what the
 * platform passkey provider needs; its challenge works once, for five
 * minutes. `PasskeyLimit` once the account has its ten.
 */
export const POST = appRoute(
  async (viewer): Promise<AppPasskeyCreation | Response> => {
    const started = await startPasskeyAddFor(viewer);
    if (!started.ok) {
      return passkeyRefusal(started.error);
    }
    const answer = passkeyCreationAnswer(started.data);
    if (!answer) {
      console.error('[passkeys] creation options without a relying party id');
      return appError('Failed', 502);
    }
    return answer;
  },
);
