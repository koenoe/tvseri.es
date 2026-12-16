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
    /** Quiet action to end onboarding permanently without connecting apps */
    finishWithoutConnecting: 'Skip & finish',
    later: 'Set up later',
    /** Web phones: the top bar's room */
    laterShort: 'Later',
    /** On top of the steps while the device is offline */
    offline: 'You’re offline. Reconnect to save your picks.',
    skip: 'Skip this step',
    /** The indicator's label: `{n}` the step, `{total}` the steps */
    step: 'Step {n} of {total}',
  },
  /** The app's line when the welcome itself can't be read (`GET /config`) */
  failed: 'Welcome didn’t load.',
  /** The app: the line under it */
  failedBody: 'Check your connection and try again.',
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
      /** The button that opens Settings → Connected apps here */
      settings: 'Connected apps',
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
    /**
     * Streaming services shown before More (owner QA 16 Dec 2026): three,
     * so the Media server group (Plex) stays above the fold at any height
     */
    shown: 3,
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
  /** The services step's region line and what a region switch leaves out */
  region: {
    change: 'Change',
    /** The Change button, for assistive tech */
    changeLabel: 'Change region, currently {country}',
    /** A switch left picked services out: `{services}` is a worded list */
    dropped: {
      many: '{services} aren’t offered in {country}, so they’re left out.',
      one: '{services} isn’t offered in {country}, so it’s left out.',
    },
    failed: 'The services for your region didn’t load.',
    /** `{origin}` in `line`: where the region came from */
    fromAccount: 'from your account',
    fromBrowser: 'from your browser’s language',
    fromDevice: 'from your device’s language',
    line: 'Services in {country} · {origin}',
    /** The picker's title when the region has no services of its own */
    popular: 'Popular where you are',
  },
  /** A grid's search and loading, as it goes */
  search: {
    clear: 'Clear search',
    error: 'Search isn’t working right now',
    errorBody: 'Nothing you picked is lost. Try again in a moment.',
    /** Show more failed */
    moreFailed: 'More suggestions didn’t load.',
    offline: 'Search needs a connection',
    offlineBody:
      'You’re offline. The suggestions still work; search comes back with the connection.',
    /** One search result; `results` for any other count */
    result: '1 result',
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
  /** A tile's state, worded: what the grids and the card say */
  states: {
    /** A stop whose place the series' facts couldn't tell (server only) */
    stopped: 'Stopped',
    upTo: 'Up to {code}',
    upToDate: 'Up to date',
    upToSeason: 'Up to S{n}',
    watching: 'Watching',
  },
  top: {
    mine: 'Today’s top on your services',
    region: 'Today’s top series',
  },
  /** The app: its primary button, where Continue sits */
  tryAgain: 'Try again',
  username: {
    /** Before the field: the profile's address */
    address: 'tvseri.es/u/',
    another: 'Another one',
    body: 'It’s your profile’s address. You can change it later in Settings.',
    /** The profile preview before anything is picked */
    nothingPicked:
      'Nothing picked yet. Your profile starts empty and fills as you watch.',
    /** The profile preview's line, parts joined with " · " */
    picked: {
      caughtUp: '{n} caught up',
      watching: '{n} Watching',
      watchlist: '{n} on Watchlist',
    },
    rules: 'Lowercase letters, numbers and single dashes · 3 to 30',
    /** Someone took it between the check and the save */
    taken: 'That username was just taken. Change it in Settings.',
    title: 'Pick a username',
  },
  watched: {
    allOfIt: 'All of it',
    body: 'Tap every series you’ve seen all of. Pick a season for the ones you stopped.',
    /** A series picked in the step before, held: "Watching · Up to S02E05" */
    onWatching: 'Watching · {label}',
    /** The card's button when the seasons don't fit as buttons */
    pickSeason: 'Pick a season',
    question: 'How far did you get?',
    /** A season's tab in the card's picker */
    season: 'Season {n}',
    seasonNote: 'Marks every episode up to the end of that season as seen.',
    /** The layers button on a tile, for assistive tech */
    seasons: '{title}: seen up to a season',
    /**
     * Under the stop answers: a partial watch picked here is history, so it
     * lands on Stopped; one still being watched belongs to the step before
     */
    stopNote:
      'Goes on your Stopped shelf. Still watching? Add it in the step before.',
    /** A stop, on its button and its tile: "Stopped after S4", "Stopped after S01E05" */
    stoppedAfter: 'Stopped after {label}',
    /** A one-season series' second choice: opens the episode picker */
    stoppedPartWay: 'Stopped part way…',
    tabs: {
      'on-your-services': 'On your services',
      'top-rated': 'Top rated',
      trending: 'Trending',
    },
    title: 'What have you watched?',
  },
  watching: {
    answers: {
      seenAll: 'Seen it all',
      started: 'Just started',
      upTo: 'I’m up to…',
      watchlist: 'Watchlist',
    },
    body: 'Say where you’re up to. Your next episodes go on Home.',
    datesLater: 'You can add dates later in your watch history.',
    notOut: 'Not out yet: {premiere}. It goes on your calendar.',
    /** A series that counts on Watched (finished or up to date), shown on Watching: "Watched · {label}" */
    onWatched: 'Watched · {label}',
    question: 'Are you watching this?',
    title: 'What are you watching?',
    upTo: {
      body: 'Marks it and everything before it.',
      failed: 'Episodes didn’t load right now.',
      /** Under the chips: `{n}` the first episode not out, `{date}` its day */
      notOut: 'E{n} isn’t out yet; the episodes after it aren’t either.',
      outOn: 'E{n} is out {date}; the episodes after it aren’t either.',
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
  count: '{done} of {total}',
  doneLabel: '{done} of {total} done',
  empty: {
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
  /** The card's art, the username step's: an address with a free handle */
  preview: {
    address: WELCOME_COPY.username.address,
    available: 'Available · yours immediately',
    /** The watching step's art: the episode on its sample poster */
    code: 'S02E05',
    /** In the address while the member's handle isn't known */
    you: 'you',
  },
  /** Each step's heading and its button: the button says what it does, never the heading again */
  steps: {
    history: {
      action: 'Connect a service',
      body: 'Connect a service and every episode you’ve watched there comes in with its date, then each new one as you watch.',
      heading: 'Bring in your watch history',
    },
    services: {
      action: 'Pick services',
      body: 'Pick the services you use. Every series page then says whether it’s on one of yours.',
      heading: 'Where do you watch?',
    },
    username: {
      action: 'Keep or change it',
      body: 'Your profile’s address is tvseri.es/u/ and your username. Keep the one you were given or pick your own.',
      heading: 'Choose your username',
    },
    watched: {
      action: 'Add finished series',
      body: 'Tap the series you’ve seen. They go on your Finished or Up to date shelf.',
      heading: 'Mark what you’ve seen',
    },
    watching: {
      action: 'Add series',
      body: 'Mark where you’re up to in the series you’re watching. Their next episodes show on Home and in Up next.',
      heading: 'Say what you’re watching',
    },
  } satisfies Readonly<
    Record<
      SetupPart,
      Readonly<{ action: string; body: string; heading: string }>
    >
  >,
  title: 'Finish setting up',
} as const;
