import type { SetupPart } from '@tvseri.es/schemas';

/**
 * The welcome's words, in one pure module: the web's steps and the app's
 * (through `GET /api/app/welcome`) say the same thing, so a wording change
 * never waits on an App Store release. `{n}`, `{q}`, `{premiere}` and
 * `{country}` are filled where they are drawn.
 */
export const WELCOME_COPY = {
  actions: {
    back: 'Back',
    continue: 'Continue',
    continueWith: 'Continue with {n}',
    done: 'Done',
    /** Web: the last step can be left with nothing connected */
    doneForNow: 'Done for now',
    later: 'Set up later',
    /** Web phones: the top bar's room */
    laterShort: 'Later',
    skip: 'Skip this step',
    /** Web: the indicator, for assistive tech */
    step: 'Step {n} of {total}',
  },
  grid: {
    end: 'That’s all we suggest here. Search for anything else.',
    noResults: 'No series called “{q}”',
    noResultsBody: 'Check the spelling, or try fewer words.',
    search: 'Search series',
    showMore: 'Show more',
  },
  history: {
    body: 'Connect a service and every episode you’ve watched there comes in, with its date, and keeps coming in. Optional: you can do it any time in Settings.',
    /** Web Chromium: rail of series synced from connected services */
    broughtIn: 'Brought in · {n}',
    /** Web phones and other browsers */
    computer: {
      body: '{browser}, connect Netflix, Prime Video and the rest in Settings → Connected apps. Every episode you’ve watched comes in, with its date.',
      browserAny: 'With Chrome, Edge or Brave on a computer',
      browserPhone: 'With Chrome on a computer',
      copied: 'Link copied',
      copy: 'Copy the link',
      title: 'Bring in your history on a computer',
      waits: 'It waits for you in Finish setting up.',
    },
    fewer: 'Fewer services',
    /** Phones and the app: connecting needs a computer */
    laterBody:
      'Your history on your services can come in too, but only from a computer. Do it later: it waits for you in Finish setting up.',
    /** The app names no services (App Review): one link to the website */
    link: {
      path: '/settings/connected-apps',
      subtitle:
        'On a computer, on tvseri.es. It waits for you in Finish setting up.',
      title: 'Bring in your watch history',
    },
    more: 'More services · {n}',
    /** Web non-Chromium: rail of picks made in the steps before */
    onProfile: 'On your profile so far · {n}',
    title: 'Bring in the rest',
    /** Web Chromium: picked services that don't support history sync yet */
    unconnectable:
      '{services} can’t be connected yet. Mark what you watch there by hand in the steps before.',
  },
  intro: {
    body: 'A few steps, about a minute: your services, what you’re watching, what you’ve seen and a username.',
    start: 'Start',
    title: 'Welcome',
  },
  /** Web: the services step's region line */
  region: {
    change: 'Change',
    failed: 'The services for your region didn’t load.',
  },
  /** Web: a grid's search, as it goes (the app words its own) */
  search: {
    clear: 'Clear search',
    error: 'Search isn’t working right now',
    errorBody: 'Nothing you picked is lost. Try again in a moment.',
    offline: 'Search needs a connection',
    offlineBody:
      'You’re offline. The suggestions still work; search comes back with the connection.',
    results: '{n} results',
    retry: 'Try again',
    searching: 'Searching…',
    suggestionsFailed: 'The suggestions didn’t load.',
  },
  services: {
    body: 'Pick yours. The suggestions in the next steps start from them.',
    none: 'None picked',
    picked: '{n} picked',
    title: 'Which services do you use?',
  },
  top: {
    mine: 'Today’s top on your services',
    region: 'Today’s top series',
  },
  username: {
    another: 'Another one',
    body: 'It’s your profile’s address. You can change it later in Settings.',
    rules: 'Lowercase letters, numbers and single dashes · 3 to 30',
    title: 'Pick a username',
  },
  watched: {
    allOfIt: 'All of it',
    body: 'Tap every series you’ve seen all of. Pick a season for the ones you stopped.',
    /** Web: a series picked in the step before, held: "Watching · Up to S02E05" */
    onWatching: 'Watching · {label}',
    question: 'How far did you get?',
    seasonNote: 'Marks every episode up to the end of that season as seen.',
    /** Web: the layers button on a tile */
    seasons: '{title}: seen up to a season',
    seen: '{n} seen',
    tabs: {
      'on-your-services': 'On your services',
      'top-rated': 'Top rated',
      trending: 'Trending',
    },
    title: 'What have you watched?',
    upToSeason: 'Up to season {n}',
  },
  watching: {
    answers: {
      remove: 'Remove',
      seenAll: 'Seen it all',
      started: 'Just started',
      upTo: 'I’m up to…',
      watchlist: 'Watchlist',
    },
    body: 'Say where you’re up to. Your next episodes go on Home.',
    datesLater: 'You can add dates later in your watch history.',
    notOut: 'Not out yet: {premiere}. It goes on your calendar.',
    picked: 'Watching · {n}',
    question: 'Are you watching this?',
    /** Web: the Watching pill's list, for assistive tech */
    remove: 'Remove {title}',
    title: 'What are you watching?',
    upTo: {
      body: 'Marks it and everything before it.',
      title: 'Which episode did you watch last?',
    },
  },
} as const;

/** Fills `{key}` placeholders */
export const fill = (
  text: string,
  values: Readonly<Record<string, string | number>>,
): string =>
  text.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );

/** Finish setting up's words: the card, the empty states and the placeholder */
export const SETUP_COPY = {
  action: 'Continue',
  count: '{done} of {total}',
  doneLabel: '{done} of {total} done',
  empty: {
    continueWatching: {
      action: 'Pick what you’re watching',
      body: 'Say where you’re up to and your next episodes show here.',
      part: 'watching',
      title: 'Nothing on Watching yet',
    },
    thisWeek: {
      action: 'Add series you follow',
      body: 'Follow a series and its next episodes and premieres land on your calendar.',
      part: 'watching',
      title: 'Nothing coming up yet',
    },
  },
  line: '{part} next · {done} of {total} done',
  parts: {
    history: 'Bring in your history',
    services: 'Your services',
    username: 'Your username',
    watched: 'What you’ve watched',
    watching: 'What you’re watching',
  } satisfies Readonly<Record<SetupPart, string>>,
  steps: {
    history: {
      action: 'Bring in watch history',
      body: 'Connect a service and every episode you’ve watched there comes in, with its date, and keeps coming in.',
      heading: 'Bring in your watch history',
    },
    services: {
      action: 'Pick your services',
      body: 'Choose where you watch so availability and recommendations start from yours.',
      heading: 'Pick your streaming services',
    },
    username: {
      action: 'Choose username',
      body: 'Keep your generated handle or pick your own short address at tvseri.es/u/you.',
      heading: 'Choose your username',
    },
    watched: {
      action: 'Mark what you’ve seen',
      body: 'Tap series you’ve already finished so your library is organised and recommendations stay fresh.',
      heading: 'Mark what you’ve seen',
    },
    watching: {
      action: 'Add watching',
      body: 'Mark where you’re up to in the series on your screen. Your next episodes appear on Home and Up next.',
      heading: 'Say what you’re watching',
    },
  } satisfies Readonly<
    Record<
      SetupPart,
      Readonly<{ action: string; body: string; heading: string }>
    >
  >,
  title: 'Finish setting up',
  usernameAvailable: 'Available · yours immediately',
} as const;
