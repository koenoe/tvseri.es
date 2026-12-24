import { describe, expect, it } from 'vitest';

import { readDisplayUsername } from '@/auth/displayUsername';
import {
  LEGACY_RECENTS_KEY,
  VIEWER_RECENTS_KEY,
} from '@/lib/search/recentsKeys';
import { SETUP_HINT_KEY, SETUP_HINT_VERSION } from '@/lib/viewer/setupHintKey';
import {
  applyHtmlHints,
  CIRCLE_HINT_KEY,
  CIRCLE_HINT_VERSION,
  HINT_KEYS,
  LANES_HINT_KEY,
  LIBRARY_HINT_KEY,
  LIBRARY_HINT_VERSION,
  PASSES_HINT_KEY,
  PASSES_HINT_VERSION,
  PROMPT_HINT_KEY,
  PROMPT_HINT_VERSION,
  SHELVES_HINT_KEY,
  SLOT_HINT_KEY,
  SLOT_HINT_VERSION,
  UP_NEXT_HINT_KEY,
  VIEWER_HINT_KEYS,
  WEEK_HINT_KEY,
  WEEK_HINT_VERSION,
} from './htmlHints';
import { profileRole } from './profileRole';

const COOKIE = '__tvseries_user';

function run(
  path: string,
  options: Readonly<{
    cookie?: string;
    stored?: string | null;
    /** The first-tracking prompt hint (`PROMPT_HINT_KEY`) */
    prompt?: string | null;
    /** Home's This week for you hint (`WEEK_HINT_KEY`) */
    week?: string | null;
    /** What Home's Continue watching slot drew last (`SLOT_HINT_KEY`) */
    slot?: string | null;
    /** Your circle's hint (`CIRCLE_HINT_KEY`) */
    circle?: string | null;
    /** Finish setting up's hint (`SETUP_HINT_KEY`) */
    setup?: string | null;
    /** The auth callback's welcome cookie: this sign-in created the account */
    newAccount?: boolean;
    throws?: boolean;
    /** `localStorage` itself threw (the script's `s=null`) */
    noStorage?: boolean;
    year?: number;
    /** The newest year with a share card (`lastCardYear`) */
    app?: string;
    cardYear?: number;
    /** No extension can answer this page (`readRuntime` is null) */
    extensionMissing?: boolean;
  }> = {},
) {
  const attributes = new Map<string, string>();
  const root = {
    removeAttribute: (name: string) => void attributes.delete(name),
    setAttribute: (name: string, value: string) =>
      void attributes.set(name, value),
  };
  const removed: string[] = [];
  const storage = options.noStorage
    ? null
    : options.throws
      ? {
          getItem: () => {
            throw new Error('blocked');
          },
          removeItem: () => {
            throw new Error('blocked');
          },
        }
      : {
          getItem: (key: string) =>
            (key === PROMPT_HINT_KEY
              ? options.prompt
              : key === WEEK_HINT_KEY
                ? options.week
                : key === SLOT_HINT_KEY
                  ? options.slot
                  : key === CIRCLE_HINT_KEY
                    ? options.circle
                    : key === SETUP_HINT_KEY
                      ? options.setup
                      : options.stored) ?? null,
          removeItem: (key: string) => void removed.push(key),
        };
  applyHtmlHints({
    app: options.app,
    cardYear: options.cardYear ?? 2025,
    extensionMissing: options.extensionMissing ?? false,
    keys: HINT_KEYS,
    lanes: () => undefined,
    newAccount: options.newAccount ?? false,
    path,
    role: profileRole,
    root,
    storage,
    user: readDisplayUsername(options.cookie ?? `${COOKIE}=kit`),
    viewerKeys: VIEWER_HINT_KEYS,
    year: options.year ?? 2026,
  });
  return { attributes: Object.fromEntries(attributes), removed };
}

/** Signed in, nothing known of the library here: hidden for this page view */
const UNKNOWN = { 'data-show-prompt': 'unknown' };

const hint = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    ids: [136315, 7],
    u: 'kit',
    v: LIBRARY_HINT_VERSION,
    ...over,
  });

describe('show library hint (the first-tracking prompt)', () => {
  it("hides the prompt for a show in the viewer's library, not for one that is not", () => {
    expect(run('/136315/the-bear', { stored: hint() }).attributes).toEqual({
      'data-show-prompt': 'no',
    });
    expect(
      run('/900004/harbour-lights', { stored: hint() }).attributes,
    ).toEqual({});
  });

  it('hides it for a show the viewer answered here (signed in), by account', () => {
    const answered = JSON.stringify({
      ids: [900004],
      u: 'kit',
      v: PROMPT_HINT_VERSION,
    });
    expect(
      run('/900004/harbour-lights', { prompt: answered }).attributes,
    ).toEqual({ 'data-show-prompt': 'no' });
    expect(
      run('/900004', { cookie: `${COOKIE}=rae`, prompt: answered }).attributes,
    ).toEqual(UNKNOWN);
  });

  it('hides it for a visitor who dismissed it here, and keeps that hint', () => {
    const dismissed = JSON.stringify({
      ids: [900004],
      u: '',
      v: PROMPT_HINT_VERSION,
    });
    const result = run('/900004', { cookie: '', prompt: dismissed });
    expect(result.attributes).toEqual({ 'data-show-prompt': 'no' });
    expect(result.removed).not.toContain(PROMPT_HINT_KEY);
    // a visitor's dismissals are not a signed-in viewer's answers
    expect(run('/900004', { prompt: dismissed }).attributes).toEqual(UNKNOWN);
    expect(run('/7', { cookie: '', prompt: dismissed }).attributes).toEqual({});
  });

  it('is keyed by the viewer: another account never reuses it', () => {
    expect(
      run('/136315', { cookie: `${COOKIE}=rae`, stored: hint() }).attributes,
    ).toEqual(UNKNOWN);
  });

  it('ignores another version and a missing hint (the library is unknown), and bad JSON', () => {
    expect(run('/7', { stored: hint({ v: 99 }) }).attributes).toEqual(UNKNOWN);
    // a corrupt hint: the prompt as before, and the next library load
    // writes a good one
    expect(run('/7', { stored: '{nope' }).attributes).toEqual({});
    expect(run('/7', { stored: hint({ ids: 'x' }) }).attributes).toEqual({});
    expect(run('/7', { stored: null }).attributes).toEqual(UNKNOWN);
  });

  it('signed in without a library hint: unknown, unless an answer here says no', () => {
    const answered = JSON.stringify({
      ids: [900004],
      u: 'kit',
      v: PROMPT_HINT_VERSION,
    });
    expect(run('/900004', { prompt: answered }).attributes).toEqual({
      'data-show-prompt': 'no',
    });
    expect(run('/7', { prompt: answered }).attributes).toEqual(UNKNOWN);
  });

  it('a new account (the welcome cookie) has an empty library: the prompt is for it', () => {
    expect(run('/7', { newAccount: true }).attributes).toEqual({});
  });

  it('an empty library hint is known: the prompt is for every show', () => {
    expect(run('/7', { stored: hint({ ids: [] }) }).attributes).toEqual({});
  });

  it('sets nothing off a show route', () => {
    expect(run('/discover', { stored: hint() }).attributes).toEqual({});
    expect(run('/person/17419/x', { stored: hint() }).attributes).toEqual({});
  });

  it('clears the stored hint when signed out, and sets nothing', () => {
    const result = run('/136315', { cookie: '', stored: hint() });
    expect(result.attributes).toEqual({});
    expect(result.removed).toEqual([
      LIBRARY_HINT_KEY,
      PASSES_HINT_KEY,
      WEEK_HINT_KEY,
      SLOT_HINT_KEY,
      CIRCLE_HINT_KEY,
      SHELVES_HINT_KEY,
      SETUP_HINT_KEY,
      UP_NEXT_HINT_KEY,
      LANES_HINT_KEY,
      // search's recents are the viewer's too (`lib/search/recentsKeys`)
      VIEWER_RECENTS_KEY,
      LEGACY_RECENTS_KEY,
    ]);
  });

  it('survives storage that throws, and keeps the prompt (no hint can ever be written)', () => {
    expect(run('/136315', { throws: true }).attributes).toEqual({});
    expect(run('/136315', { noStorage: true }).attributes).toEqual({});
  });
});

const circleHint = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    ids: [136315, 7],
    t: 1,
    u: 'kit',
    v: CIRCLE_HINT_VERSION,
    ...over,
  });

describe('Your circle hint', () => {
  it('says yes on a show the viewer’s circle has, beside the prompt’s own hint', () => {
    expect(
      run('/136315/the-bear', { circle: circleHint(), stored: hint() })
        .attributes,
    ).toEqual({ 'data-show-circle': 'yes', 'data-show-prompt': 'no' });
    expect(
      run('/136315', { circle: circleHint(), stored: hint({ ids: [] }) })
        .attributes,
    ).toEqual({ 'data-show-circle': 'yes' });
    // the prompt unknown: the line goes under the progress bar
    expect(run('/136315', { circle: circleHint() }).attributes).toEqual({
      ...UNKNOWN,
      'data-show-circle': 'yes',
    });
  });

  it('says nothing for a show the circle hasn’t, another viewer’s or version, or junk', () => {
    const shown = (circle: string) =>
      run('/99', { circle, stored: hint() }).attributes['data-show-circle'];
    expect(shown(circleHint())).toBeUndefined();
    expect(
      run('/136315', { circle: circleHint({ u: 'rae' }), stored: hint() })
        .attributes,
    ).toEqual({ 'data-show-prompt': 'no' });
    expect(
      run('/136315', { circle: circleHint({ v: 0 }), stored: hint() })
        .attributes,
    ).toEqual({ 'data-show-prompt': 'no' });
    expect(run('/136315', { circle: '{', stored: hint() }).attributes).toEqual({
      'data-show-prompt': 'no',
    });
  });

  it('never for a visitor, and not off a show route', () => {
    expect(
      run('/136315', { circle: circleHint(), cookie: '' }).attributes,
    ).toEqual({});
    expect(run('/', { circle: circleHint() }).attributes).toEqual({
      'data-home': 'member',
      'data-home-slot': 'continue',
      'data-setup-unknown': '',
    });
  });
});

const passesHint = (over: Record<string, unknown> = {}) =>
  JSON.stringify({ n: 3, p: 1, u: 'kit', v: PASSES_HINT_VERSION, ...over });

describe('Passes hint', () => {
  const at = (stored: string | null, options = {}) =>
    run('/settings/connected-apps', { stored, ...options }).attributes;

  it('says how many were connected, and that Plex was one', () => {
    expect(at(passesHint())).toEqual({ 'data-passes': 3, 'data-plex': '' });
    expect(at(passesHint({ n: 0, p: undefined }))).toEqual({
      'data-passes': 0,
    });
  });

  it('a link to a pass opens none where none was connected', () => {
    expect(at(passesHint({ n: 0, p: undefined }), { app: 'netflix' })).toEqual({
      'data-passes': 0,
    });
    expect(at(passesHint(), { app: 'netflix' })).toMatchObject({
      'data-app': 'netflix',
    });
  });

  it('draws a stack of 3 until this browser knows: another viewer’s, an old one and junk don’t count', () => {
    const unknown = { 'data-passes': '3' };
    expect(at(null)).toEqual(unknown);
    expect(at(passesHint({ n: 5 }), { cookie: `${COOKIE}=rae` })).toEqual(
      unknown,
    );
    expect(at(passesHint({ v: 99 }))).toEqual(unknown);
    expect(at(passesHint({ n: 'huge' }))).toEqual(unknown);
    expect(at(passesHint({ n: 12 }))).toEqual(unknown);
    expect(at('{nope')).toEqual(unknown);
    expect(at(passesHint(), { throws: true })).toEqual(unknown);
    expect(at(null, { app: 'netflix' })).toEqual({
      ...unknown,
      'data-app': 'netflix',
    });
  });

  it('sets nothing on other settings routes', () => {
    expect(
      run('/settings/profile', { stored: passesHint() }).attributes,
    ).toEqual({});
  });
});

describe('stats year hint', () => {
  it('compares the path year with the current year, reserving Share only for the owner', () => {
    expect(run('/u/lena/stats/2025', { cookie: '' }).attributes).toEqual({
      'data-stats-year': 'finished',
    });
    expect(
      run('/u/lena/stats/2025', { cookie: `${COOKIE}=other` }).attributes,
    ).toEqual({
      'data-stats-year': 'finished',
    });
    expect(
      run('/u/lena/stats/2025', { cookie: `${COOKIE}=lena` }).attributes,
    ).toEqual({
      'data-stats-share': '',
      'data-stats-year': 'finished',
    });
    expect(
      run('/u/lena/stats/2026', { cookie: `${COOKIE}=lena` }).attributes,
    ).toEqual({
      'data-stats-year': 'current',
    });
    expect(
      run('/u/lena/stats/2027', { cookie: `${COOKIE}=lena` }).attributes,
    ).toEqual({
      'data-stats-year': 'future',
    });
  });

  // From December the year in progress has its card, so Share is reserved for the owner
  it('reserves Share for the owner up to the newest year with a card', () => {
    expect(
      run('/u/lena/stats/2026', { cardYear: 2026, cookie: `${COOKIE}=lena` })
        .attributes,
    ).toEqual({
      'data-stats-share': '',
      'data-stats-year': 'current',
    });
    expect(
      run('/u/lena/stats/2026', { cardYear: 2026, cookie: `${COOKIE}=other` })
        .attributes,
    ).toEqual({
      'data-stats-year': 'current',
    });
    expect(
      run('/u/lena/stats/2027', { cardYear: 2026, cookie: `${COOKIE}=lena` })
        .attributes,
    ).toEqual({
      'data-stats-year': 'future',
    });
  });

  it('is set even without storage', () => {
    expect(
      run('/u/lena/stats/2024', { throws: true }).attributes['data-stats-year'],
    ).toBe('finished');
  });
});

describe('Home hint', () => {
  /** A member's Home: Continue watching's placeholder in the slot */
  /** A member's Home: Continue watching; no setup hint here yet */
  const MEMBER = {
    'data-home': 'member',
    'data-home-slot': 'continue',
    'data-setup-unknown': '',
  };

  /** A new viewer's Home: Finish setting up over an empty Continue watching */
  const NEW = {
    'data-home': 'new',
    'data-home-slot': 'none',
    'data-setup': 'services',
  };

  it('says new when the viewer is signed in and their library is known to be empty', () => {
    expect(run('/', { stored: hint({ ids: [] }) }).attributes).toEqual(NEW);
  });

  it('says new for an account this sign-in created, before any library hint', () => {
    expect(run('/', { newAccount: true, stored: null }).attributes).toEqual(
      NEW,
    );
    // the library, once known here, is the better word
    expect(run('/', { newAccount: true, stored: hint() }).attributes).toEqual(
      MEMBER,
    );
  });

  it('says member for any other signed-in viewer, hint or not', () => {
    expect(run('/', { stored: hint() }).attributes).toEqual(MEMBER);
    expect(run('/', { stored: null }).attributes).toEqual(MEMBER);
    expect(
      run('/', { cookie: `${COOKIE}=rae`, stored: hint({ ids: [] }) })
        .attributes,
    ).toEqual(MEMBER);
  });

  it('sets nothing for a visitor, and not off Home', () => {
    expect(
      run('/', { cookie: '', stored: hint({ ids: [] }) }).attributes,
    ).toEqual({});
    expect(run('/discover', { stored: hint({ ids: [] }) }).attributes).toEqual(
      {},
    );
  });
});

describe('Continue watching slot hint', () => {
  const slot = (
    drawn: string,
    u = 'kit',
    extra: Record<string, unknown> = {},
  ) => JSON.stringify({ s: drawn, u, v: SLOT_HINT_VERSION, ...extra });

  it('holds what the slot drew on this viewer’s last visit, whatever the library says', () => {
    // a member whose Up next was empty: nothing held
    expect(run('/', { slot: slot('none'), stored: hint() }).attributes).toEqual(
      {
        'data-home': 'member',
        'data-home-slot': 'none',
        'data-setup-unknown': '',
      },
    );
    expect(
      run('/', { slot: slot('continue'), stored: hint({ ids: [] }) })
        .attributes,
    ).toEqual({
      'data-home': 'new',
      'data-home-slot': 'continue',
      'data-setup': 'services',
    });
  });

  it('falls back to the library for another viewer’s hint, another version or a value it doesn’t know', () => {
    expect(
      run('/', { slot: slot('none', 'rae'), stored: hint() }).attributes[
        'data-home-slot'
      ],
    ).toBe('continue');
    expect(
      run('/', {
        slot: JSON.stringify({ s: 'none', u: 'kit', v: 0 }),
        stored: hint(),
      }).attributes['data-home-slot'],
    ).toBe('continue');
    expect(
      run('/', { slot: slot('everything'), stored: hint() }).attributes[
        'data-home-slot'
      ],
    ).toBe('continue');
    // Get started's slot, before Finish setting up took its place
    expect(
      run('/', { slot: slot('get-started'), stored: hint() }).attributes[
        'data-home-slot'
      ],
    ).toBe('continue');
  });

  it('sets data-home-lane to the In progress rows the slot drew, only when there were fewer than three', () => {
    const lane = (l: unknown) =>
      run('/', { slot: slot('continue', 'kit', { l }), stored: hint() })
        .attributes['data-home-lane'];
    expect(lane(1)).toBe('1');
    expect(lane(2)).toBe('2');
    expect(lane(3)).toBeUndefined();
    expect(lane('2')).toBeUndefined();
    expect(
      run('/', { slot: slot('continue', 'rae', { l: 1 }), stored: hint() })
        .attributes['data-home-lane'],
    ).toBeUndefined();
  });

  it('sets data-home-sync only when Home’s slot kept y: 1 for this viewer', () => {
    expect(
      run('/', { slot: slot('continue', 'kit', { y: 1 }), stored: hint() })
        .attributes,
    ).toEqual({
      'data-home': 'member',
      'data-home-slot': 'continue',
      'data-home-sync': '',
      'data-setup-unknown': '',
    });
    expect(
      run('/', { slot: slot('none', 'kit', { y: 1 }), stored: hint() })
        .attributes,
    ).toEqual({
      'data-home': 'member',
      'data-home-slot': 'none',
      'data-home-sync': '',
      'data-setup-unknown': '',
    });
    expect(
      run('/', { slot: slot('continue', 'rae', { y: 1 }), stored: hint() })
        .attributes['data-home-sync'],
    ).toBeUndefined();
    expect(
      run('/', {
        cookie: '',
        slot: slot('continue', 'kit', { y: 1 }),
        stored: hint(),
      }).attributes['data-home-sync'],
    ).toBeUndefined();
    expect(
      run('/discover', {
        slot: slot('continue', 'kit', { y: 1 }),
        stored: hint(),
      }).attributes['data-home-sync'],
    ).toBeUndefined();
  });
});

describe('Finish setting up hint', () => {
  const open = (u = 'kit', version = SETUP_HINT_VERSION) =>
    JSON.stringify({
      c: '2 of 5',
      n: 'watching',
      u,
      v: version,
    });
  const closed = JSON.stringify({ u: 'kit', v: SETUP_HINT_VERSION });

  it('holds the row on Home while this viewer’s setup was open, whatever the library says', () => {
    expect(run('/', { setup: open(), stored: hint() }).attributes).toEqual({
      'data-home': 'member',
      'data-home-slot': 'continue',
      'data-setup': 'watching',
    });
  });

  it('holds it on profiles too (the owner’s overview draws the row), and nowhere else', () => {
    expect(run('/u/kit', { setup: open() }).attributes).toEqual({
      'data-setup': 'watching',
    });
    for (const path of ['/136315', '/discover', '/settings/connected-apps']) {
      expect(run(path, { setup: open() }).attributes['data-setup']).toBe(
        undefined,
      );
    }
  });

  it('holds nothing once it closed, even for a new viewer', () => {
    expect(
      run('/', { setup: closed, stored: hint({ ids: [] }) }).attributes,
    ).toEqual({ 'data-home': 'new', 'data-home-slot': 'none' });
  });

  it('ignores another viewer’s hint, another version and junk: the library decides on Home', () => {
    for (const setup of [open('rae'), open('kit', 0), '[]', 'null']) {
      expect(run('/', { setup, stored: hint() }).attributes['data-setup']).toBe(
        undefined,
      );
      expect(
        run('/', { setup, stored: hint({ ids: [] }) }).attributes['data-setup'],
      ).toBe('services');
    }
  });

  it('never for a visitor', () => {
    expect(run('/', { cookie: '', setup: open() }).attributes).toEqual({});
  });

  // A member's first Home or overview on this browser: no hint says whether
  // the card is open, and holding the wrong space moves the page either way
  it('holds the card back for this page view when no hint says (a member, storage that reads)', () => {
    for (const setup of [null, open('rae'), open('kit', 0)]) {
      expect(
        run('/', { setup, stored: hint() }).attributes['data-setup-unknown'],
      ).toBe('');
      expect(run('/u/kit', { setup }).attributes['data-setup-unknown']).toBe(
        '',
      );
    }
  });

  it('knows it with a hint, open or closed, and for a new viewer', () => {
    for (const setup of [open(), closed]) {
      for (const path of ['/', '/u/kit']) {
        expect(
          run(path, { setup, stored: hint() }).attributes['data-setup-unknown'],
        ).toBe(undefined);
      }
    }
    expect(
      run('/', { stored: hint({ ids: [] }) }).attributes['data-setup-unknown'],
    ).toBe(undefined);
    expect(
      run('/', { newAccount: true }).attributes['data-setup-unknown'],
    ).toBe(undefined);
  });

  it('never without storage (no hint would ever come), for a visitor, or off Home and profiles', () => {
    expect(run('/', { noStorage: true }).attributes['data-setup-unknown']).toBe(
      undefined,
    );
    expect(run('/', { cookie: '' }).attributes).toEqual({});
    for (const path of ['/136315', '/discover', '/settings/connected-apps']) {
      expect(run(path).attributes['data-setup-unknown']).toBe(undefined);
    }
  });
});

describe('This week for you hint', () => {
  const week = (count: number, u = 'kit') =>
    JSON.stringify({ n: count, u, v: WEEK_HINT_VERSION });
  const member = {
    'data-home': 'member',
    'data-home-slot': 'continue',
    'data-setup-unknown': '',
  };

  it('says none when this viewer’s last known week was empty', () => {
    expect(run('/', { week: week(0) }).attributes).toEqual({
      ...member,
      'data-home-week': 'none',
    });
  });

  it.each([
    // stored before the row needed three series: no row comes now
    [1, 'none'],
    [2, 'none'],
    [3, '3'],
    [4, '4+'],
  ])('says how many tickets it held, none under three: %i', (count, value) => {
    expect(run('/', { week: week(count) }).attributes['data-home-week']).toBe(
      value,
    );
  });

  it('says nothing for another viewer’s hint, another version or a count off its range', () => {
    expect(run('/', { week: week(0, 'rae') }).attributes).toEqual(member);
    expect(
      run('/', { week: JSON.stringify({ e: 1, u: 'kit', v: 1 }) }).attributes,
    ).toEqual(member);
    for (const count of [5, -1, 1.5]) {
      expect(run('/', { week: week(count) }).attributes).toEqual(member);
    }
  });

  it('says nothing off Home', () => {
    expect(run('/discover', { week: week(0) }).attributes).toEqual({});
  });
});

// A link to an open pass: the placeholder is that pass, never the stack
describe('Open pass hint', () => {
  it('says so on Connected apps only', () => {
    expect(
      run('/settings/connected-apps', { app: 'netflix' }).attributes,
    ).toMatchObject({ 'data-app': 'netflix' });
    expect(run('/settings/connected-apps').attributes).not.toHaveProperty(
      'data-app',
    );
    expect(run('/settings/profile', { app: 'netflix' }).attributes).toEqual({});
  });
});

// The ping can't answer before the first paint, but a browser that has no
// way to reach an extension is known to be missing it there: the extension
// card's ghost is the missing card, so nothing under it moves when the
// answer comes (the rail's Brought in jumped down by the card's growth)
describe('Extension card hint', () => {
  it('says missing on Connected apps when no extension can answer', () => {
    expect(
      run('/settings/connected-apps', { extensionMissing: true }).attributes,
    ).toMatchObject({ 'data-extension': 'missing' });
  });

  it('says nothing when one can, or on another route', () => {
    expect(run('/settings/connected-apps').attributes).not.toHaveProperty(
      'data-extension',
    );
    expect(
      run('/settings/profile', { extensionMissing: true }).attributes,
    ).toEqual({});
  });

  it('does not lean on storage', () => {
    expect(
      run('/settings/connected-apps', { extensionMissing: true, throws: true })
        .attributes,
    ).toMatchObject({ 'data-extension': 'missing' });
  });
});
