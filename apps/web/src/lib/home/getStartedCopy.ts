import { HISTORY_APPS_IN_PROSE } from '@/lib/watchSource/inProse';

/** The three Get Started steps' copy and order, shared by web and the app API */
export const STEP_COPY = {
  alreadySeen: {
    body: 'Mark a few; they get the Watched label and shape the rows below.',
    number: 2,
    title: 'Series you’ve seen',
  },
  history: {
    body: `Connect ${HISTORY_APPS_IN_PROSE}, or import a CSV.`,
    number: 3,
    title: 'Your history',
  },
  services: {
    body: 'Netflix, Prime Video, Apple TV… so home shows what you can actually watch.',
    number: 1,
    title: 'Your services',
  },
} as const;

export const STEP_ORDER = ['services', 'alreadySeen', 'history'] as const;
