import {
  type AppSetup,
  type AppSetupService,
  SETUP_PARTS,
  type SetupPart,
  type SetupStatus,
} from '@tvseri.es/schemas';

import { fill, SETUP_COPY } from './copy';

type SetupAnswerOptions = Readonly<{
  handle?: string | null;
  posters?: ReadonlyArray<string>;
  /** The services the art draws (`loadSetupServices`) */
  services?: ReadonlyArray<AppSetupService>;
}>;

/**
 * Bring in your history needs nothing more: the server's history part (a
 * sync or Plex connected), or setup closed for good (connected or dismissed),
 * whose parts are placeholders and never read.
 */
export const historySettled = (status: SetupStatus): boolean =>
  status.hidden || status.parts.history;

/**
 * The card's pills as plain progress: the done parts first, then the one it
 * asks now, then the rest, so a part done out of order never sits after the
 * cyan one (the heading names the step)
 */
const progressBars = (status: SetupStatus): AppSetup['bars'] => {
  const bars = SETUP_PARTS.map((part) => ({ done: status.parts[part], part }));
  return [
    ...bars.filter((bar) => bar.done),
    ...bars.filter((bar) => !bar.done),
  ];
};

/** The first open part of setup (or `services` as fallback). */
export function nextSetupPart(status: SetupStatus): SetupPart {
  return SETUP_PARTS.find((part) => !status.parts[part]) ?? SETUP_PARTS[0];
}

/**
 * Finish setting up, worded: the card on Home and the profile, the account
 * menu's item and the empty states that lead back into the welcome. One
 * builder for the web and the app's answers. null once the API says hidden
 * (a connected app, or its card closed: `setupStatusOf`).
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
    bars: progressBars(status),
    body: stepCopy.body,
    close: { ...SETUP_COPY.close },
    count: fill(SETUP_COPY.doneLabel, values),
    doneCount: status.doneCount,
    empty: {
      thisWeek: { ...SETUP_COPY.empty.thisWeek },
    },
    handle: options.handle ?? null,
    heading: stepCopy.heading,
    line: fill(SETUP_COPY.line, { ...values, part: SETUP_COPY.parts[next] }),
    next,
    posters: [...(options.posters ?? [])].slice(0, 3),
    preview: { ...SETUP_COPY.preview, services: [...(options.services ?? [])] },
    title: SETUP_COPY.title,
    total,
  };
}
