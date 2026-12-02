/**
 * Where search's recents live (`recents.ts`). A signed-in viewer's are
 * theirs alone: their key is one of the viewer hints a signed-out browser
 * drops (`VIEWER_HINT_KEYS`), so they don't outlive signing out. A
 * visitor's stay from page to page under their own key. Apart from the
 * store, so the pre-paint script's list doesn't pull the store in.
 */
export const VIEWER_RECENTS_KEY = 'tvseries:search-recents';
export const VISITOR_RECENTS_KEY = 'tvseries:search-recents:visitor';

/** Before the split: one key for everyone, whoever was signed in. Dropped signed out. */
export const LEGACY_RECENTS_KEY = 'tvseries-search-recents';
