// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  OWNER_VISITOR_SHEET,
  VISITOR_RULE,
} from '@/components/ui/viewer/ownerVisitorRule';
import { SIGNED_IN_RULE } from '@/components/ui/viewer/reveal';
import { setCookie } from '@/test/setCookie';
import {
  CIRCLE_HINT_KEY,
  CIRCLE_HINT_VERSION,
  HINT_KEYS,
  LANES_SHEET,
  LIBRARY_HINT_KEY,
  LIBRARY_HINT_VERSION,
} from './htmlHints';
import { viewerHintsScript } from './viewerHintsScript';

/** Stand-in for adopted sheets (jsdom has none) */
class FakeSheet {
  text = '';
  replaceSync(text: string) {
    this.text = text;
  }
}

const sheets = () =>
  (document.adoptedStyleSheets as unknown as FakeSheet[]).map(
    (sheet) => sheet.text,
  );

const run = () => new Function(viewerHintsScript)();

const signIn = (value: string) => {
  setCookie(`__tvseries_user=${value}; path=/`);
};

beforeEach(() => {
  vi.stubGlobal('CSSStyleSheet', FakeSheet);
  Object.defineProperty(document, 'adoptedStyleSheets', {
    configurable: true,
    value: [],
    writable: true,
  });
  document.documentElement.removeAttribute('data-flat-glass');
});

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
  setCookie('__tvseries_user=; path=/; max-age=0');
  window.history.replaceState(null, '', '/');
  delete (window as unknown as Record<string, unknown>)[OWNER_VISITOR_SHEET];
});

describe('the pre-paint script (inlined in every document)', () => {
  it('stays small: 5,308 bytes minified (SWC, as a production build)', async () => {
    const swc = await import('next/dist/build/swc');
    await swc.loadBindings();
    const { code } = await swc.minify(viewerHintsScript, {
      compress: true,
      mangle: true,
    });
    // The one pinned limit: grow it only on purpose. Per hint
    // (minified): cookie read 163, Home (and its This week hint, 84: the ticket count; its
    // Continue watching slot hint and the new account's Home, 215)/show
    // prompt (89 of it: the unknown library, the welcome cookie's new
    // account)/Stats/Plex 1,160, Your circle's line 119 (its key, the
    // read, the attribute and its clearing signed out), its arguments as
    // one named object (the keys too) 163 more than positional, the
    // Library's shelves hint 172 (its key in both lists, the read, the
    // attribute and its clearing), the
    // viewer's hint keys as the one list `forgetViewer` drops too 83 (and
    // search's recents keys in it 52), region
    // about 830 (its line carries the English "the" rule; 26 keep it to
    // Discover, off every other first paint), the signed-in
    // rule and owner/visitor about 430, the wrapper (keys, storage, the
    // stylesheet helpers, the header's handle and flat-glass flag) about 430,
    // Stats' Share placeholder 191 (`lastCardYear` embedded, its attribute,
    // its clearing, and the owner username check: only the profile owner sees
    // Share), Home's sync-note flag (`data-home-sync`, piggybacked on `slot`)
    // 58, a first sync's strip (`data-home-strip`, the same) 56, its In progress rows (`data-home-lane`, the same) 77, Finish setting
    // up's hint 163 (its key in both lists, the read on Home and profiles, the
    // attribute and its clearing; Get started's slot value gone), the one
    // owner check both profile rules share (`profileRole`) 62, the overview's
    // up-next hint (`data-up-next`: its key in both lists, the read, the
    // attribute and its clearing) 195, Connected apps' extension hint
    // (`data-extension`: the runtime check, the attribute and its
    // clearing) 141, its open pass (`data-app`: the query's check, the
    // attribute and its clearing) 85, how many are connected (`data-passes`,
    // `data-plex`, and no open pass where none is; 3 while it isn't known)
    // 195. The overview's lanes 146 (their key in both lists, the read, the
    // sheet the stored rules go in: the rules are made on the server, so
    // nothing here builds them). The sign-in's fragment off the address 66.
    // The welcome's step
    // (`data-welcome-step`) is its own page's script (`welcomeStep.ts`), not
    // every document's.
    expect(code.length).toBeLessThanOrEqual(5308);
    // self-contained: no import of a module the embedded source would need
    // (`!important` in its CSS is fine)
    expect(viewerHintsScript).not.toMatch(/\bimport\b|__vite_ssr_import/);
  });

  it('puts the signed-in handle in --viewer-handle as a closed CSS string', () => {
    setCookie(`__tvseries_user=${encodeURIComponent('a"}b\\c')}; path=/`);
    run();
    expect(sheets()).toContain(':root{--viewer-handle:"a\\"}b\\\\c"}');
  });

  // `STAY_ON_WEB`: a copied address must still open the app
  it('drops the fragment a sign-in returned with from the address, and no other', () => {
    window.history.replaceState(null, '', '/1396/breaking-bad?season=2#web');
    run();
    expect(window.location.href).toMatch(/\/1396\/breaking-bad\?season=2$/);
    window.history.replaceState(null, '', '/privacy#cookies');
    run();
    expect(window.location.hash).toBe('#cookies');
  });

  it('sets no handle signed out', () => {
    run();
    expect(sheets().some((text) => text.includes('--viewer-handle'))).toBe(
      false,
    );
  });

  it('flags a device with 4 cores or fewer for the flat glass', () => {
    const cores = vi.spyOn(navigator, 'hardwareConcurrency', 'get');
    // jsdom reports Apple's vendor string, as Safari does
    const vendor = vi.spyOn(navigator, 'vendor', 'get');
    vendor.mockReturnValue('Google Inc.');
    cores.mockReturnValue(4);
    run();
    expect(document.documentElement.hasAttribute('data-flat-glass')).toBe(true);
    document.documentElement.removeAttribute('data-flat-glass');
    cores.mockReturnValue(8);
    run();
    expect(document.documentElement.hasAttribute('data-flat-glass')).toBe(
      false,
    );
    cores.mockRestore();
    vendor.mockRestore();
  });

  it('keeps the blur on Apple WebKit, whose core count is capped', () => {
    const cores = vi.spyOn(navigator, 'hardwareConcurrency', 'get');
    const vendor = vi.spyOn(navigator, 'vendor', 'get');
    cores.mockReturnValue(2);
    vendor.mockReturnValue('Apple Computer, Inc.');
    run();
    expect(document.documentElement.hasAttribute('data-flat-glass')).toBe(
      false,
    );
    cores.mockRestore();
    vendor.mockRestore();
  });

  it('shows the signed-in-only space for a signed-in viewer, from the one cookie read', () => {
    signIn('alex');
    run();
    expect(sheets()).toContain(SIGNED_IN_RULE);
  });

  it.each([
    ['signed out', null],
    ['an empty display cookie', ''],
    ['a display cookie that is not URL encoding', '%E0%A4%A'],
  ])('keeps it hidden %s, like the header and the hints', (_, value) => {
    if (value !== null) {
      signIn(value);
    }
    run();
    expect(sheets()).not.toContain(SIGNED_IN_RULE);
    expect(sheets().some((text) => text.includes('--viewer-handle'))).toBe(
      false,
    );
  });

  it('picks the visitor’s placeholders on someone else’s profile', () => {
    signIn('alex');
    window.history.replaceState(null, '', '/u/juno/history');
    run();
    expect(sheets()).toContain(VISITOR_RULE);
    const win = window as unknown as Record<string, FakeSheet>;
    expect(win[OWNER_VISITOR_SHEET]?.text).toBe(VISITOR_RULE);
  });

  it('keeps the owner’s on your own profile, and none signed out', () => {
    signIn('alex');
    window.history.replaceState(null, '', '/u/Alex');
    run();
    expect(sheets()).not.toContain(VISITOR_RULE);
    setCookie('__tvseries_user=; path=/; max-age=0');
    document.adoptedStyleSheets = [];
    delete (window as unknown as Record<string, unknown>)[OWNER_VISITOR_SHEET];
    run();
    expect(
      (window as unknown as Record<string, unknown>)[OWNER_VISITOR_SHEET],
    ).toBeUndefined();
  });

  it('fits the lanes’ placeholders to the profile’s last visit here, in a sheet of their own', () => {
    const [key, version] = HINT_KEYS.lanes;
    const rules = '[data-placeholder=paused]{order:1}';
    window.localStorage.setItem(
      key,
      JSON.stringify({ p: { alex: rules }, u: 'alex', v: version }),
    );
    const win = window as unknown as Record<string, FakeSheet | undefined>;
    signIn('alex');
    window.history.replaceState(null, '', '/u/alex');
    run();
    expect(sheets()).toContain(rules);
    expect(win[LANES_SHEET]?.text).toBe(rules);
    delete win[LANES_SHEET];

    window.history.replaceState(null, '', '/u/juno');
    run();
    expect(win[LANES_SHEET]).toBeUndefined();
  });

  /**
   * It runs before the first paint on every page, so what it costs is what
   * it does, not how fast a machine is: with a 5000-show library it reads
   * its hints, parses one, writes only attributes of `<html>` and reads no
   * layout.
   */
  it('does a bounded amount of work on a show, even with a 5000-show library', () => {
    signIn('nina');
    window.history.replaceState(null, '', '/136315/the-bear');
    window.localStorage.setItem(
      LIBRARY_HINT_KEY,
      JSON.stringify({
        ids: Array.from({ length: 5000 }, (_, index) => index + 136_000),
        u: 'nina',
        v: LIBRARY_HINT_VERSION,
      }),
    );
    const getItem = vi.spyOn(Storage.prototype, 'getItem');
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const parse = vi.spyOn(JSON, 'parse');
    const layoutReads = [
      vi.spyOn(Element.prototype, 'getBoundingClientRect'),
      vi.spyOn(Element.prototype, 'getClientRects'),
      vi.spyOn(window, 'getComputedStyle'),
    ];
    const observer = new MutationObserver(() => {});
    observer.observe(document, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true,
    });

    run();

    const writes = observer
      .takeRecords()
      .map((record) => `${record.type}:${(record.target as Element).tagName}`);
    observer.disconnect();
    expect(document.documentElement.getAttribute('data-show-prompt')).toBe(
      'no',
    );
    // the library hint, and the prompt hint's key when signed in
    expect(getItem).toHaveBeenCalled();
    expect(getItem.mock.calls.length).toBeLessThanOrEqual(2);
    expect(parse).toHaveBeenCalledTimes(1);
    expect(setItem).not.toHaveBeenCalled();
    for (const read of layoutReads) {
      expect(read).not.toHaveBeenCalled();
    }
    expect([...new Set(writes)]).toEqual(['attributes:HTML']);
    document.documentElement.removeAttribute('data-show-prompt');
  });
});

describe('the show prompt without a library hint', () => {
  afterEach(() => {
    setCookie('__tvseries_welcome=; path=/; max-age=0');
    document.documentElement.removeAttribute('data-show-prompt');
  });

  it('hides it for this page view, but not for a new account (the welcome cookie)', () => {
    signIn('kit');
    window.history.replaceState(null, '', '/136315/the-bear');
    run();
    expect(document.documentElement.getAttribute('data-show-prompt')).toBe(
      'unknown',
    );
    setCookie('__tvseries_welcome=1; path=/');
    run();
    expect(document.documentElement.hasAttribute('data-show-prompt')).toBe(
      false,
    );
  });
});

describe('Your circle’s line', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-show-circle');
    document.documentElement.removeAttribute('data-show-prompt');
  });

  it('is reserved on a show the viewer’s circle has, and dropped signed out', () => {
    window.localStorage.setItem(
      CIRCLE_HINT_KEY,
      JSON.stringify({ ids: [136315], t: 1, u: 'kit', v: CIRCLE_HINT_VERSION }),
    );
    signIn('kit');
    window.history.replaceState(null, '', '/136315/the-bear');
    run();
    expect(document.documentElement.getAttribute('data-show-circle')).toBe(
      'yes',
    );

    setCookie('__tvseries_user=; path=/; max-age=0');
    run();
    expect(document.documentElement.hasAttribute('data-show-circle')).toBe(
      false,
    );
    expect(window.localStorage.getItem(CIRCLE_HINT_KEY)).toBeNull();
  });
});
