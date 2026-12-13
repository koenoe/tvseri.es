/**
 * Cookie names and options. The names and options are what browsers hold
 * today: changing one logs everybody out. No `server-only`: the header reads
 * the display cookie on the client.
 */

export const SESSION_COOKIE_NAME = '__tvseries_session';
export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  maxAge: 60 * 60 * 24 * 365,
  path: '/',
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
};

/**
 * Display-only copy of the logged-in username, so the header can be rendered
 * on the client and cached pages need no per-request render for it. It is NOT
 * HttpOnly and NOT trusted: read it only through `readDisplayUsername`
 * (`auth/displayUsername.ts`), and only for display or as a hint (the profile
 * starts the owner's reads early on it, `ownerHint.ts`); who the viewer is
 * always comes from the session cookie. It is written and deleted together
 * with the session cookie (`auth/sessionCookies.ts`, `proxy.ts`).
 */
export const USER_DISPLAY_COOKIE_NAME = '__tvseries_user';
export const USER_DISPLAY_COOKIE_OPTIONS = {
  ...SESSION_COOKIE_OPTIONS,
  httpOnly: false,
};

/**
 * Set by the auth callback when a sign-in created the account: a pre-paint
 * hint that this browser's viewer has an empty library, before any library
 * hint is stored here (`newAccount` in `lib/viewer/htmlHints.ts`), so Home
 * and the show page hold no space for what a new member can't have yet.
 * Nothing reads it on the server and nothing deletes it: it runs out. Not
 * HttpOnly (the pre-paint script reads it), and only ever a hint.
 */
export const WELCOME_COOKIE_NAME = '__tvseries_welcome';
export const WELCOME_COOKIE_OPTIONS = {
  httpOnly: false,
  // the welcome comes first now: long enough to reach Home after it
  maxAge: 60 * 30,
  path: '/',
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
};
