import { SETUP_PARTS } from '@tvseri.es/schemas';
import * as v from 'valibot';

import { readDisplayUsername } from '@/auth/displayUsername';
import { readAs } from '@/lib/api/readAs';
import { persistSetupHint } from '@/lib/welcome/setupHint';

const SetupHintAnswerSchema = v.object({
  setup: v.nullable(
    v.object({ count: v.string(), next: v.picklist(SETUP_PARTS) }),
  ),
});

/**
 * Keeps Finish setting up as the server now draws it (`GET /api/me/setup`),
 * once `after` (a save in flight) settles, so Home's first frame after the
 * welcome holds the card it will get. A failed read keeps the hint it had.
 */
export async function refreshSetupHint(
  after?: Promise<unknown>,
): Promise<void> {
  await after?.catch(() => undefined);
  const answer = await readAs(fetch('/api/me/setup'), SetupHintAnswerSchema);
  if (answer) {
    persistSetupHint(readDisplayUsername(document.cookie), answer.setup);
  }
}
