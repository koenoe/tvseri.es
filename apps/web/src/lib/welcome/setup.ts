import {
  type AppSetup,
  SETUP_PARTS,
  type SetupPart,
  type SetupStatus,
} from '@tvseri.es/schemas';

import { fill, SETUP_COPY } from './copy';

export type SetupAnswerOptions = Readonly<{
  handle?: string | null;
  posters?: ReadonlyArray<string>;
}>;

/** The first open part of setup (or `services` as fallback). */
export function nextSetupPart(status: SetupStatus): SetupPart {
  return SETUP_PARTS.find((part) => !status.parts[part]) ?? SETUP_PARTS[0];
}

/**
 * Finish setting up, worded: the card on Home and the profile, and the empty
 * states that lead back into the welcome. One builder for the web and the
 * app's answers. null once every part is done or 30 days after sign-up
 * (`hidden`, the API's rule).
 */
export function setupAnswer(
  status: SetupStatus,
  options: SetupAnswerOptions = {},
): AppSetup | null {
  if (status.hidden) {
    return null;
  }
  const total = SETUP_PARTS.length;
  const next = nextSetupPart(status);
  const stepCopy = SETUP_COPY.steps[next];
  const values = { done: status.doneCount, total };
  return {
    action: stepCopy.action,
    bars: SETUP_PARTS.map((part) => ({ done: status.parts[part], part })),
    body: stepCopy.body,
    count: fill(SETUP_COPY.count, values),
    doneCount: status.doneCount,
    empty: {
      continueWatching: { ...SETUP_COPY.empty.continueWatching },
      thisWeek: { ...SETUP_COPY.empty.thisWeek },
    },
    handle: options.handle ?? null,
    heading: stepCopy.heading,
    line: fill(SETUP_COPY.line, { ...values, part: SETUP_COPY.parts[next] }),
    next,
    posters: [...(options.posters ?? [])].slice(0, 3),
    title: SETUP_COPY.title,
    total,
  };
}
