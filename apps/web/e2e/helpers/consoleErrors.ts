import type { ConsoleMessage, Page } from '@playwright/test';

/** The TMDB-shaped image URLs the rig answers with a 404 (`helpers/test.ts`) */
const TMDB_IMAGE = /^https:\/\/image\.tmdb\.org\//;

/**
 * The rig's images, not the page's errors: a TMDB image the rig answers
 * with a 404, or the auth stub's own (`/img/*` on localhost), which the
 * site's CSP blocks (it allows TMDB's image host only)
 */
const isRigImage = (message: ConsoleMessage) =>
  TMDB_IMAGE.test(message.location().url) ||
  (message.text().includes('Content Security Policy') &&
    /'http:\/\/localhost:\d+\/img\//.test(message.text()));

/**
 * Every console error and uncaught error from now on (hydration mismatches
 * log both), but the rig's images
 */
export function consoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && !isRigImage(message)) {
      errors.push(message.text());
    }
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}
