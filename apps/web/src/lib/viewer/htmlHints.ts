import {
  LEGACY_RECENTS_KEY,
  VIEWER_RECENTS_KEY,
} from '@/lib/search/recentsKeys';

import type { HintKey } from './hintStorage';
import type { profileRole } from './profileRole';
import { SETUP_HINT, SETUP_HINT_KEY } from './setupHintKey';

/**
 * Hints for placeholders that depend on the viewer or on the date, set on
 * `<html>` before the first paint so CSS can pick the right placeholder with
 * no request (the server HTML is the same for everyone). React would report
 * these attributes as a hydration mismatch, so the root layout's `<html>`
 * carries `suppressHydrationWarning` (one element deep, nothing below it):
 *
 * - `data-home="new|member"` on Home, for a signed-in viewer: `new` when the
 *   library hint on this browser is empty (or, before there is one, this
 *   sign-in created the account: `newAccount`), else `member`. A new
 *   viewer's signed-in rows hold no space.
 * - `data-home-slot="continue|none"` on Home, for a signed-in viewer: what
 *   Continue watching's slot drew on their last visit here
 *   (`persistHomeHint`), so its placeholder is that one: Continue watching
 *   (454px) or nothing (an empty Up next; Finish setting up takes the stage
 *   while open, `data-setup`). Without a hint, as the library says (`new`:
 *   nothing).
 * - `data-setup="<next step>"` on Home and profiles, for a signed-in viewer
 *   whose Finish setting up was open when Home or their profile last drew
 *   it here (`persistSetupHint`): the row's placeholder on Home and the
 *   profile (the step sets its body's lines), and Home's empty states.
 *   Without a hint, on Home, as the library says (`new`: open, at
 *   `services`).
 * - `data-setup-unknown` on Home and the overview, for a signed-in member
 *   with no setup hint here (their first visit on this browser), when
 *   storage reads: the card (and This week's empty state that leads into
 *   the welcome, `SETUP_HELD_BACK`) is held back for this page view, as the
 *   prompt is (`data-show-prompt="unknown"`). Held open, a closed setup
 *   would leave a gap that closes; held closed, an open one would push the
 *   page down. The page writes the hint; the next visit knows.
 * - `data-home-sync` on Home, for a signed-in viewer: present when
 *   Continue watching's slot had a sync note on their last visit (`SLOT_HINT_KEY`
 *   carries `y: 1`), so its ghost reserves the note on desktop before the
 *   stream lands.
 * - `data-home-strip` on Home, for a signed-in viewer: present when
 *   Continue watching's slot drew a first sync's strip on their last visit
 *   (`p: 1` in `SLOT_HINT_KEY`), so its placeholder holds the strip's
 *   place: the side column's top on desktop, above the tile below it, or
 *   alone without the row.
 * - `data-home-lane="1|2"` on Home, for a signed-in viewer: how many In
 *   progress rows Continue watching drew on their last visit here (`l` in
 *   `SLOT_HINT_KEY`), only when fewer than three. Its placeholder draws
 *   that many and is only as tall as them, as the lane is. Without it,
 *   three.
 * - `data-show-prompt="no"` on a show route when this browser knows the
 *   first-tracking prompt ("Seen The Bear before?", part of the static shell
 *   for everyone) is not for this viewer: signed in, the show is in their
 *   library hint or they answered it here; signed out, they dismissed it
 *   here (`PROMPT_HINT_KEY`). The prompt is hidden by CSS before the first
 *   paint, so nothing moves when the viewer's marks arrive.
 *   `data-show-prompt="unknown"`: signed in, and this browser has no library
 *   hint for the viewer yet (their first page here, a cleared or evicted
 *   storage). Shown, the prompt would close on a tracked show; hidden and
 *   opened by their marks, it would push the page down on another: either
 *   way the page jumps. So it stays hidden for this page view, whatever the
 *   marks say; the page writes the hint, and the next visit knows. A new
 *   account (`newAccount`, the callback's welcome cookie) has an empty
 *   library, so the prompt is for every show.
 * - `data-show-circle="yes"` on a show route, for a signed-in viewer whose
 *   circle hint on this browser has the show (`CIRCLE_HINT_KEY`): Your
 *   circle's line is reserved, in the prompt's card while it shows, else
 *   under the progress bar. The hint decides the box for the whole load:
 *   what the page reads never resizes it.
 * - `data-stats-year="finished|current|future"` on a stats route, from the
 *   year in the path against the current year (the phone's sentence
 *   placeholder), and `data-stats-share` when the year has its share card
 *   (up to `cardYear`, `lastCardYear`): its Share is reserved.
 * - `data-home-week="none|3|4+"` on Home, for a signed-in viewer: how
 *   many tickets This week for you drew on their last visit here
 *   (`persistHomeHint`). Under three there is no row (`thisWeekOf`), so its
 *   placeholder holds no space, also for a 1 or 2 stored before that rule.
 *   The fold pill is held only past three, or without a hint.
 * - `data-passes="<n>"` on `/settings/connected-apps`, for a signed-in
 *   viewer: how many apps were connected when this browser last drew them
 *   or the Settings menu counted them (`persistPassesHint`), `data-plex` when Plex was one: the placeholder is
 *   a stack that tall, or none at 0. Without a hint, a stack of 3: who comes
 *   here mostly has some, and passes pushing the page down is the worse guess.
 * - `data-app="<app>"` on `/settings/connected-apps`, for a signed-in viewer
 *   whose link opens an app's pass (`?app=`): the placeholder is that opened
 *   pass, not the stack.
 * - `data-extension="missing"` on `/settings/connected-apps`, for a
 *   signed-in viewer whose browser has no way to reach an extension (no
 *   `chrome.runtime.sendMessage`): the extension card's ghost is the
 *   missing card the ping will answer, so nothing under it moves.
 * - `data-up-next="empty"` on a profile's overview, for a signed-in viewer:
 *   its Watching now (your own Up next) was the empty line when it loaded
 *   here last (`UP_NEXT_HINT_KEY`), so its placeholder is that line, not
 *   the card. Without a hint, the card.
 * - The lanes' placeholders on a profile's overview, for a signed-in viewer
 *   who has seen it here (`LANES_HINT_KEY`): not an attribute but the rules
 *   that fit them to what the profile had (`laneGhostRules`), given to `lanes`
 *   to adopt. Without a hint, the busy profile's.
 * - `data-shelves="stopped"` on a Library, for a signed-in viewer:
 *   the shelves left out at 0 that their own nav drew on their last visit
 *   here (`ShelvesHint`), so its ghost draws them (`globals.css`; only your
 *   own Library shows that ghost). Without a hint, the ghost's guess.
 *
 * Cosmetic only, like the display cookie: nothing is ever authorised on it.
 */

/** The viewer's tracked show ids (`persistLibraryHint`), one entry per browser. */
export const LIBRARY_HINT_KEY = 'tvseries:library-hint';
export const LIBRARY_HINT_VERSION = 1;

/**
 * Shows whose first-tracking prompt this browser's viewer answered (signed
 * in, `u` = their display username) or dismissed (signed out, `u` = ''):
 * `{ v, u, ids }`, written by the prompt (`rememberPromptAnswer`).
 */
export const PROMPT_HINT_KEY = 'tvseries:first-tracking-hint';
export const PROMPT_HINT_VERSION = 1;

/**
 * How many apps were connected, Plex among them or not, `{ v, u, n, p? }`,
 * one entry per browser (`persistPassesHint`).
 */
export const PASSES_HINT_KEY = 'tvseries:passes-hint';
export const PASSES_HINT_VERSION = 1;

/**
 * How many tickets Home's This week for you drew, `{ v, u, n }` with `n`
 * 0–4 (4 for four and more), one entry per browser (`persistHomeHint`).
 */
export const WEEK_HINT_KEY = 'tvseries:week-hint';
export const WEEK_HINT_VERSION = 2;

/** What Home's Continue watching slot drew last, `{ v, u, s, y?, l?, p? }` (`persistHomeHint`; `p`: a first sync's strip), one entry per browser. */
export const SLOT_HINT_KEY = 'tvseries:home-slot-hint';
export const SLOT_HINT_VERSION = 1;

/**
 * The shows the people this browser's viewer follows have, `{ v, u, t, ids }`
 * (`lib/circle/circleHint`), one entry per browser.
 */
export const CIRCLE_HINT_KEY = 'tvseries:circle-hint';
export const CIRCLE_HINT_VERSION = 1;

/**
 * The shelves left out at 0 (`HIDDEN_AT_ZERO`) that the viewer's own Library
 * nav drew last, `{ v, u, s }` with `s` space-separated
 * (`persistShelvesHint`), one entry per browser.
 */
export const SHELVES_HINT_KEY = 'tvseries:shelves-hint';
const SHELVES_HINT_VERSION = 1;

/**
 * The profiles whose up-next block loaded as the empty line here, `{ v, u, n }`
 * with `n` their usernames, lowercase, the latest last (`persistUpNextHint`),
 * one entry per browser.
 */
export const UP_NEXT_HINT_KEY = 'tvseries:up-next-hint';
const UP_NEXT_HINT_VERSION = 1;

/**
 * How the blocks of a profile's overview stood when it loaded here, `{ v, u, p }`
 * with `p` the rules that fit their placeholders (`laneGhostRules`) by username,
 * lowercase, the latest last (`persistLanesHint`), one entry per browser. The
 * version goes up when the placeholders' marks change (`laneGhosts.ts`).
 */
export const LANES_HINT_KEY = 'tvseries:lanes-hint';
const LANES_HINT_VERSION = 1;

/** On the window: the sheet with those rules, for `RouteHints` to rewrite */
export const LANES_SHEET = '__tvLanesSheet';

/**
 * What belongs to a signed-in viewer: a browser signed out (the pre-paint
 * script) or told the viewer is gone (`forgetViewer`) keeps none of it. The
 * prompt hint stays: it holds a visitor's answers too. Search's recents
 * are here too (`lib/search/recentsKeys`): not a hint, but the viewer's.
 */
export const VIEWER_HINT_KEYS: ReadonlyArray<string> = [
  LIBRARY_HINT_KEY,
  PASSES_HINT_KEY,
  WEEK_HINT_KEY,
  SLOT_HINT_KEY,
  CIRCLE_HINT_KEY,
  SHELVES_HINT_KEY,
  SETUP_HINT_KEY,
  UP_NEXT_HINT_KEY,
  LANES_HINT_KEY,
  VIEWER_RECENTS_KEY,
  LEGACY_RECENTS_KEY,
];

export type HintKeys = Readonly<
  Record<
    | 'circle'
    | 'lanes'
    | 'library'
    | 'passes'
    | 'prompt'
    | 'setup'
    | 'shelves'
    | 'slot'
    | 'upNext'
    | 'week',
    HintKey
  >
>;

export const HINT_KEYS: HintKeys = {
  circle: [CIRCLE_HINT_KEY, CIRCLE_HINT_VERSION],
  lanes: [LANES_HINT_KEY, LANES_HINT_VERSION],
  library: [LIBRARY_HINT_KEY, LIBRARY_HINT_VERSION],
  passes: [PASSES_HINT_KEY, PASSES_HINT_VERSION],
  prompt: [PROMPT_HINT_KEY, PROMPT_HINT_VERSION],
  setup: SETUP_HINT,
  shelves: [SHELVES_HINT_KEY, SHELVES_HINT_VERSION],
  slot: [SLOT_HINT_KEY, SLOT_HINT_VERSION],
  upNext: [UP_NEXT_HINT_KEY, UP_NEXT_HINT_VERSION],
  week: [WEEK_HINT_KEY, WEEK_HINT_VERSION],
};

/**
 * Sets (or clears) the hints for a path. Self-contained on purpose: the root
 * pre-paint script (`viewerHintsScript`) is this function's source
 * (`.toString()`), and client navigations call it too (`RouteHints`), so it
 * must not use anything from outside it. Small on purpose: every HTML
 * document carries it. Every storage access can throw. So its `read` is a
 * copy of `readHint` (`hintStorage`), cut down to what the script needs:
 * an import wouldn't be there once the function is stringified, and
 * Valibot would cost every document its weight.
 */
export function applyHtmlHints({
  app,
  cardYear,
  extensionMissing,
  keys,
  lanes,
  newAccount,
  path,
  role,
  root,
  storage,
  user,
  viewerKeys,
  year,
}: Readonly<{
  /** the app whose pass the address opens (`?app=`) */
  app?: string;
  /** `HINT_KEYS` (passed in: the function is embedded on its own) */
  keys: HintKeys;
  /** adopts the rules for an overview's lanes (`LANES_SHEET`) */
  lanes: (rules: string) => void;
  /** `VIEWER_HINT_KEYS`: dropped signed out */
  viewerKeys: ReadonlyArray<string>;
  /** this sign-in created the account (the welcome cookie): nothing tracked */
  newAccount: boolean;
  path: string;
  /** `profileRole` (passed in, as `keys`): whose profile the path is */
  role: typeof profileRole;
  root: Pick<HTMLElement, 'removeAttribute' | 'setAttribute'>;
  storage: Pick<Storage, 'getItem' | 'removeItem'> | null;
  /** the display cookie's username (`readCookieUser`), null signed out */
  user: string | null;
  year: number;
  /** the newest year with a share card (`lastCardYear`) */
  cardYear: number;
  /** no extension can answer this page (`readRuntime` is null) */
  extensionMissing: boolean;
}>): void {
  try {
    for (const name of [
      'app',
      'extension',
      'home',
      'home-slot',
      'home-sync',
      'home-strip',
      'home-lane',
      'home-week',
      'show-prompt',
      'show-circle',
      'stats-year',
      'stats-share',
      'passes',
      'plex',
      'shelves',
      'setup',
      'setup-unknown',
      'up-next',
    ]) {
      root.removeAttribute(`data-${name}`);
    }
    const stats = /^\/u\/([^/]+)\/stats\/(\d{4})(?:\/|$)/.exec(path);
    if (stats) {
      const shown = Number(stats[2]);
      root.setAttribute(
        'data-stats-year',
        shown < year ? 'finished' : shown === year ? 'current' : 'future',
      );
      role(stats[1] ?? '', user) === 'owner' &&
        shown <= cardYear &&
        root.setAttribute('data-stats-share', '');
    }
    // a stored hint of this version for this viewer ('' signed out), or null
    const read = ([name, v]: HintKey, owner: string) => {
      const raw = storage?.getItem(name);
      const hint = raw ? JSON.parse(raw) : null;
      return hint && hint.v === v && hint.u === owner ? hint : null;
    };
    const show = /^\/(\d+)(?:\/|$)/.exec(path);
    const id = Number(show?.[1]);
    // the series is in this list of ids (the library, or the prompts
    // answered here: dismissed signed out)
    const listed = (hint: { ids?: unknown } | null) =>
      Array.isArray(hint?.ids) && hint.ids.indexOf(id) > -1;
    const noPrompt = () => root.setAttribute('data-show-prompt', 'no');
    if (!user) {
      // Signed out: nothing of the last viewer stays on this browser
      for (const name of viewerKeys) {
        storage?.removeItem(name);
      }
      if (show && listed(read(keys.prompt, ''))) {
        noPrompt();
      }
      return;
    }
    if (/^\/settings\/connected-apps\/?$/.test(path)) {
      app && root.setAttribute('data-app', app);
      extensionMissing && root.setAttribute('data-extension', 'missing');
      // not known here: a small stack, as who comes here mostly has some
      root.setAttribute('data-passes', '3');
      const passes = read(keys.passes, user);
      // Nothing connected: the link has nothing to open
      passes?.n === 0 && root.removeAttribute('data-app');
      if (passes?.n < 9) {
        root.setAttribute('data-passes', passes.n);
        passes.p && root.setAttribute('data-plex', '');
      }
      return;
    }
    // a Library: the shelves your nav drew last here, space-separated for
    // CSS's `~=`; it styles only your ghost (hidden on someone else's)
    const drawn = /^\/u\/[^/]+\/library/.test(path)
      ? read(keys.shelves, user)?.s
      : null;
    if (drawn != null) {
      root.setAttribute('data-shelves', drawn);
    }
    // an overview whose up-next block was the empty line last here
    const overview = /^\/u\/([^/]+)$/.exec(path)?.[1]?.toLowerCase();
    if (overview) {
      if (read(keys.upNext, user)?.n?.indexOf(overview) > -1) {
        root.setAttribute('data-up-next', 'empty');
      }
      const rules = read(keys.lanes, user)?.p?.[overview];
      rules && lanes(rules);
    }
    const home = path === '/';
    // Finish setting up, open when Home or the profile last drew it here; its
    // next step (the card's body runs to three lines on a phone for some)
    const setup = home || /^\/u\//.test(path) ? read(keys.setup, user) : null;
    const setupStep = setup?.n || 'services';
    // Home or an overview (the card's places) with no hint to say whether
    // it's open: the card is held back for this page view, as either guess
    // would move the page; its hint is written for the next. Without
    // storage no hint ever comes, so the card shows.
    const setupUnknown = () =>
      storage && !setup && root.setAttribute('data-setup-unknown', '');
    if (!home && !show) {
      setup?.c && root.setAttribute('data-setup', setupStep);
      overview && setupUnknown();
      return;
    }
    // Home without storage or a hint: a member, as when there is none yet
    const library = read(keys.library, user);
    if (home) {
      // a signed-in viewer whose library is known to be empty is new, as is
      // an account this sign-in created, before its library is known here
      const fresh = library
        ? Array.isArray(library.ids) && !library.ids.length
        : newAccount;
      root.setAttribute('data-home', fresh ? 'new' : 'member');
      // a new viewer's setup is open until a hint here says otherwise
      (setup ? setup.c : fresh) && root.setAttribute('data-setup', setupStep);
      fresh || setupUnknown();
      // the slot as it was drawn last here, else as the library says
      const slotHint = read(keys.slot, user);
      const slot = slotHint?.s;
      root.setAttribute(
        'data-home-slot',
        ['continue', 'none'].indexOf(slot) > -1
          ? slot
          : fresh
            ? 'none'
            : 'continue',
      );
      // the sync note in its head (`y`), a first sync's strip (`p`)
      slotHint?.y && root.setAttribute('data-home-sync', '');
      slotHint?.p && root.setAttribute('data-home-strip', '');
      // the In progress rows it drew, when fewer than three
      if (slotHint?.l === 1 || slotHint?.l === 2) {
        root.setAttribute('data-home-lane', String(slotHint.l));
      }
      // the tickets the week drew last here, 4 and more alike; a 1 or 2 was
      // stored before the row needed three (`thisWeekOf`): none comes now
      const week = ['none', 'none', 'none', '3', '4+'][
        read(keys.week, user)?.n
      ];
      if (week) {
        root.setAttribute('data-home-week', week);
      }
      return;
    }
    if (listed(library) || listed(read(keys.prompt, user))) {
      noPrompt();
    } else if (storage && !newAccount && !library) {
      // storage that reads would keep a hint: the page writes it (without
      // storage none ever comes, and the prompt stays)
      root.setAttribute('data-show-prompt', 'unknown');
    }
    // last: a broken circle hint costs only its own line
    if (listed(read(keys.circle, user))) {
      root.setAttribute('data-show-circle', 'yes');
    }
  } catch {
    // no storage, no hint: the page draws without it
  }
}
