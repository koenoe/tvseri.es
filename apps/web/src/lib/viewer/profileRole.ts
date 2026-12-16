/**
 * Whose profile this is to the viewer, by name: the profile's username (the
 * URL's) against the display cookie's (`readCookieUser`); null signed out.
 * Usernames are lowercase on the server, but a URL may spell one otherwise.
 * Cosmetic only, like the display cookie: it picks placeholders and shows
 * Stats' Share, never what anyone may read or do (the server decides that).
 * Self-contained: the pre-paint script embeds it by its source.
 */
export function profileRole(
  page: string,
  viewer: string | null,
): 'owner' | 'visitor' | null {
  return viewer
    ? page.toLowerCase() === viewer.toLowerCase()
      ? 'owner'
      : 'visitor'
    : null;
}
