// @vitest-environment jsdom

import { afterEach, describe, expect, it } from 'vitest';

import { forgetViewer } from '@/components/menu/displayCookie';
import { profileRole } from '@/lib/viewer/profileRole';
import { setCookie } from '@/test/setCookie';
import {
  applyHtmlHints,
  HINT_KEYS,
  VIEWER_HINT_KEYS,
} from '../viewer/htmlHints';
import { useRecents } from './recents';
import type { SearchCell } from './sections';

const show = (id: number): SearchCell => ({
  href: `/${id}`,
  id,
  image: '',
  key: `show-${id}`,
  kind: 'show',
  name: `Show ${id}`,
});

const signIn = () => setCookie('__tvseries_user=kit; path=/');
const signOut = () => setCookie('__tvseries_user=; path=/; max-age=0');

/** A new document: the pre-paint script, then the store reads storage */
const newDocument = async () => {
  applyHtmlHints({
    cardYear: 2025,
    extensionMissing: false,
    keys: HINT_KEYS,
    lanes: () => undefined,
    newAccount: false,
    path: '/',
    role: profileRole,
    root: document.documentElement,
    storage: window.localStorage,
    user: document.cookie.includes('__tvseries_user=kit') ? 'kit' : null,
    viewerKeys: VIEWER_HINT_KEYS,
    year: 2026,
  });
  await useRecents.persist.rehydrate();
};

const keys = () => useRecents.getState().recents.map((cell) => cell.key);

afterEach(async () => {
  signOut();
  window.localStorage.clear();
  await useRecents.persist.rehydrate();
});

describe('search recents and signing out', () => {
  it('a signed-in viewer’s recents are gone once this browser is signed out', async () => {
    signIn();
    await newDocument();
    useRecents.getState().add(show(1));
    signOut();
    await newDocument();
    expect(keys()).toEqual([]);
    // and nothing of theirs is left in storage for the next one
    expect(JSON.stringify({ ...window.localStorage })).not.toContain('show-1');
  });

  it('a visitor keeps their own recents from page to page', async () => {
    await newDocument();
    useRecents.getState().add(show(2));
    await newDocument();
    expect(keys()).toEqual(['show-2']);
  });

  it('a viewer the server says is gone stops seeing their recents at once', async () => {
    signIn();
    await newDocument();
    useRecents.getState().add(show(3));
    forgetViewer();
    await Promise.resolve();
    expect(keys()).toEqual([]);
  });

  it('a page Back brings from before signing out shows the visitor’s recents, not the viewer’s', async () => {
    signIn();
    await newDocument();
    useRecents.getState().add(show(4));
    signOut();
    // restored from the back/forward cache: no new document, no cookie event
    const restored = new Event('pageshow');
    Object.defineProperty(restored, 'persisted', { value: true });
    window.dispatchEvent(restored);
    await Promise.resolve();
    expect(keys()).toEqual([]);
  });
});
