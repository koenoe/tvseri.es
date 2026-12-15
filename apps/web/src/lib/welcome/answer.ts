import {
  type AppSetup,
  type AppWelcome,
  type AppWelcomeTop,
  SETUP_PARTS,
  WELCOME_LISTS,
} from '@tvseri.es/schemas';

import { WELCOME_COPY } from './copy';

/** "Another one" offers this many handles before it starts again */
const ALTERNATIVES = 5;

type WatchedTabList = Exclude<(typeof WELCOME_LISTS)[number], 'watching'>;

const isWatchedTab = (
  list: (typeof WELCOME_LISTS)[number],
  hasServices: boolean,
): list is WatchedTabList =>
  list !== 'watching' && (hasServices || list !== 'on-your-services');

/** The watched step's tabs: the services' own only once one is picked */
export const watchedTabs = (hasServices: boolean) =>
  WELCOME_LISTS.filter((list): list is WatchedTabList =>
    isWatchedTab(list, hasServices),
  ).map((list) => ({
    label: WELCOME_COPY.watched.tabs[list],
    list,
  }));

/**
 * The welcome's words and the member's starting point: one answer for the
 * web page and the app (`GET /api/app/welcome`). `generate` makes the
 * handles "Another one" offers (`generateUsername`).
 */
export function welcomeAnswer({
  generate,
  hasServices,
  setup,
  top,
  username,
}: Readonly<{
  generate: () => string;
  hasServices: boolean;
  setup: AppSetup | null;
  top: AppWelcomeTop | null;
  username: string;
}>): AppWelcome {
  const copy = WELCOME_COPY;
  const alternatives = [
    ...new Set(Array.from({ length: ALTERNATIVES * 2 }, generate)),
  ]
    .filter((handle) => handle !== username)
    .slice(0, ALTERNATIVES);
  return {
    actions: {
      back: copy.actions.back,
      continue: copy.actions.continue,
      continueWith: copy.actions.continueWith,
      done: copy.actions.done,
      later: copy.actions.later,
      skip: copy.actions.skip,
    },
    grid: { ...copy.grid },
    history: {
      body: copy.history.laterBody,
      link: { ...copy.history.link },
      title: copy.history.title,
    },
    intro: { ...copy.intro },
    services: { ...copy.services },
    setup,
    steps: [...SETUP_PARTS],
    top,
    username: {
      alternatives,
      another: copy.username.another,
      body: copy.username.body,
      current: username,
      rules: copy.username.rules,
      title: copy.username.title,
    },
    watched: {
      allOfIt: copy.watched.allOfIt,
      body: copy.watched.body,
      onWatching: copy.watched.onWatching,
      question: copy.watched.question,
      seasonNote: copy.watched.seasonNote,
      tabs: watchedTabs(hasServices),
      title: copy.watched.title,
      upToSeason: copy.watched.upToSeason,
    },
    watching: {
      answers: { ...copy.watching.answers },
      body: copy.watching.body,
      datesLater: copy.watching.datesLater,
      notOut: copy.watching.notOut,
      question: copy.watching.question,
      title: copy.watching.title,
      upTo: { ...copy.watching.upTo },
    },
  };
}
