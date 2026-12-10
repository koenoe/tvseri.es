import { cacheControlHeader } from '@tvseri.es/constants';

/**
 * CDN cache headers for public, cookie-less route handlers. Never use them on
 * user-specific routes. CDN only (no `max-age`), so browsers always
 * revalidate with the CDN.
 */
export const CACHE_HEADERS = {
  /**
   * The app's config copy (`/api/app/config`): as short as the cached
   * record it is read from, so an edit usually reaches the apps within 10
   * minutes, 20 at worst (`CACHE_LIFE.config`)
   */
  config: cacheControlHeader('config', { scope: 'cdn' }),
  medium: cacheControlHeader('medium', { scope: 'cdn' }),
  short: cacheControlHeader('short', { scope: 'cdn' }),
  /** An answer built from a failed read: rebuilt by the next visit 30 s on */
  unavailable: cacheControlHeader('unavailable', { scope: 'cdn' }),
} as const;

type Life = keyof typeof CACHE_HEADERS | 'no-store';

/**
 * A public route's JSON answer. With `life` the CDN keeps it for that
 * profile (`no-store`: never); without, it sets no Cache-Control.
 */
export const publicJson = (
  body: unknown,
  { life, status }: Readonly<{ life?: Life; status?: number }> = {},
): Response =>
  Response.json(body, {
    headers: life
      ? { 'Cache-Control': life === 'no-store' ? life : CACHE_HEADERS[life] }
      : undefined,
    status,
  });

/**
 * "Not found": uncached for a path that can't name anything (a malformed
 * id), kept `short` for one the API says doesn't exist.
 */
export const notFoundJson = (life?: 'short'): Response =>
  publicJson({ error: 'Not found' }, { life, status: 404 });

/** A read that threw: a 502 the CDN doesn't keep */
export const failedJson = (): Response =>
  publicJson({ error: 'Failed' }, { status: 502 });

/** The API couldn't answer (`Unavailable`): a 502 the CDN doesn't keep */
export const unavailableJson = (): Response =>
  publicJson({ error: 'Unavailable' }, { status: 502 });
