import {
  type AppSetup,
  SETUP_PARTS,
  type SetupStatus,
} from '@tvseri.es/schemas';

import { fill, SETUP_COPY } from './copy';

/**
 * Finish setting up, worded: the row on Home and the profile, the account
 * menu's item and the empty states that lead back into the welcome. One
 * builder for the web and the app's answers. null once the API says hidden
 * (a connected app, or Skip & finish: `setupStatusOf`).
 */
export function setupAnswer(status: SetupStatus): AppSetup | null {
  if (status.hidden) {
    return null;
  }
  const total = SETUP_PARTS.length;
  const next =
    SETUP_PARTS.find((part) => !status.parts[part]) ?? SETUP_PARTS[0];
  const values = { done: status.doneCount, total };
  return {
    action: SETUP_COPY.action,
    bars: SETUP_PARTS.map((part) => ({ done: status.parts[part], part })),
    count: fill(SETUP_COPY.count, values),
    doneCount: status.doneCount,
    empty: {
      continueWatching: { ...SETUP_COPY.empty.continueWatching },
      thisWeek: { ...SETUP_COPY.empty.thisWeek },
    },
    line: fill(SETUP_COPY.line, { ...values, part: SETUP_COPY.parts[next] }),
    next,
    title: SETUP_COPY.title,
    total,
  };
}
