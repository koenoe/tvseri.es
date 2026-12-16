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
 * handles "Another one" offers (`generateUsername`); `region` is where the
 * member is, what the suggestions are asked for.
 */
export function welcomeAnswer({
  generate,
  hasServices,
  region,
  setup,
  top,
  username,
}: Readonly<{
  generate: () => string;
  hasServices: boolean;
  region: string;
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
      doneForNow: copy.actions.doneForNow,
      finishWithoutConnecting: copy.actions.finishWithoutConnecting,
      later: copy.actions.later,
      offline: copy.actions.offline,
      skip: copy.actions.skip,
      step: copy.actions.step,
    },
    grid: { ...copy.grid },
    history: {
      body: copy.history.laterBody,
      link: { ...copy.history.link },
      onProfile: copy.history.onProfile,
      shown: copy.history.shown,
      title: copy.history.title,
    },
    intro: { ...copy.intro },
    region: {
      change: copy.region.change,
      changeLabel: copy.region.changeLabel,
      code: region,
      dropped: { ...copy.region.dropped },
      failed: copy.region.failed,
      fromAccount: copy.region.fromAccount,
      fromDevice: copy.region.fromDevice,
      line: copy.region.line,
      popular: copy.region.popular,
    },
    search: {
      clear: copy.search.clear,
      error: copy.search.error,
      errorBody: copy.search.errorBody,
      moreFailed: copy.search.moreFailed,
      offline: copy.search.offline,
      offlineBody: copy.search.offlineBody,
      result: copy.search.result,
      results: copy.search.results,
      retry: copy.search.retry,
      searching: copy.search.searching,
      suggestionsFailed: copy.search.suggestionsFailed,
    },
    services: { ...copy.services },
    setup,
    states: {
      upTo: copy.states.upTo,
      upToSeason: copy.states.upToSeason,
    },
    steps: [...SETUP_PARTS],
    top,
    username: {
      address: copy.username.address,
      alternatives,
      another: copy.username.another,
      body: copy.username.body,
      current: username,
      nothingPicked: copy.username.nothingPicked,
      picked: { ...copy.username.picked },
      rules: copy.username.rules,
      taken: copy.username.taken,
      title: copy.username.title,
    },
    watched: {
      allOfIt: copy.watched.allOfIt,
      body: copy.watched.body,
      countsOnWatching: copy.watched.countsOnWatching,
      onWatching: copy.watched.onWatching,
      pickSeason: copy.watched.pickSeason,
      question: copy.watched.question,
      season: copy.watched.season,
      seasonNote: copy.watched.seasonNote,
      seasons: copy.watched.seasons,
      stopNote: copy.watched.stopNote,
      stoppedAfter: copy.watched.stoppedAfter,
      stoppedPartWay: copy.watched.stoppedPartWay,
      tabs: watchedTabs(hasServices),
      title: copy.watched.title,
    },
    watching: {
      answers: { ...copy.watching.answers },
      body: copy.watching.body,
      datesLater: copy.watching.datesLater,
      notOut: copy.watching.notOut,
      onWatched: copy.watching.onWatched,
      question: copy.watching.question,
      title: copy.watching.title,
      upTo: { ...copy.watching.upTo },
    },
  };
}
