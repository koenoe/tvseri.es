// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  applyHtmlHints,
  HINT_KEYS,
  VIEWER_HINT_KEYS,
} from '@/lib/viewer/htmlHints';
import { profileRole } from '@/lib/viewer/profileRole';

import { persistLanesHint } from './persistLanesHint';

afterEach(() => {
  window.localStorage.clear();
});

/** The rules the pre-paint script adopts from the stored hint, for `viewer` on `path` */
const lanes = (path: string, viewer: string | null = 'kit') => {
  let adopted: string | null = null;
  applyHtmlHints({
    cardYear: 2025,
    extensionMissing: false,
    keys: HINT_KEYS,
    lanes: (rules) => {
      adopted = rules;
    },
    newAccount: false,
    path,
    role: profileRole,
    root: document.createElement('html'),
    storage: window.localStorage,
    user: viewer,
    viewerKeys: VIEWER_HINT_KEYS,
    year: 2026,
  });
  return adopted;
};

describe('persistLanesHint', () => {
  it('a profile’s rules fit its placeholders on the next first paint, whatever the URL’s case', () => {
    persistLanesHint('kit', 'nina', 'a{order:1}');
    expect(lanes('/u/nina')).toBe('a{order:1}');
    expect(lanes('/u/Nina')).toBe('a{order:1}');
  });

  it('only on that profile’s overview', () => {
    persistLanesHint('kit', 'nina', 'a{order:1}');
    expect(lanes('/u/juno')).toBeNull();
    expect(lanes('/u/nina/library/watching')).toBeNull();
    expect(lanes('/')).toBeNull();
  });

  it('holds the last visit’s, and writes only what changed', () => {
    persistLanesHint('kit', 'nina', 'a{order:1}');
    const write = vi.spyOn(Storage.prototype, 'setItem');
    persistLanesHint('kit', 'nina', 'a{order:1}');
    expect(write).not.toHaveBeenCalled();
    persistLanesHint('kit', 'nina', 'a{order:2}');
    expect(lanes('/u/nina')).toBe('a{order:2}');
  });

  it('is this viewer’s alone, and gone once they sign out', () => {
    persistLanesHint('kit', 'nina', 'a{order:1}');
    expect(lanes('/u/nina', 'rae')).toBeNull();
    expect(lanes('/u/nina', null)).toBeNull();
    expect(window.localStorage.length).toBe(0);
  });

  it('ignores a hint of another version or shape', () => {
    const [key, version] = HINT_KEYS.lanes;
    const store = (hint: unknown) =>
      window.localStorage.setItem(key, JSON.stringify(hint));
    store({ p: { nina: 'a{order:1}' }, u: 'kit', v: version + 1 });
    expect(lanes('/u/nina')).toBeNull();
    store({ p: ['nina'], u: 'kit', v: version });
    expect(lanes('/u/nina')).toBeNull();
    persistLanesHint('kit', 'nina', 'a{order:1}');
    expect(lanes('/u/nina')).toBe('a{order:1}');
  });

  it('keeps the last 20 profiles', () => {
    for (let n = 1; n <= 21; n += 1) {
      persistLanesHint('kit', `member-${n}`, `a{order:${n}}`);
    }
    expect(lanes('/u/member-1')).toBeNull();
    expect(lanes('/u/member-2')).toBe('a{order:2}');
    expect(lanes('/u/member-21')).toBe('a{order:21}');
  });

  it('writes nothing signed out', () => {
    persistLanesHint(null, 'nina', 'a{order:1}');
    expect(window.localStorage.length).toBe(0);
  });
});
