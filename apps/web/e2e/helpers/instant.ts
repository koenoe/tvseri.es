// biome-ignore lint/style/noRestrictedImports: the one place that wraps Next's instant()
import { instant as nextInstant } from '@next/playwright';
import type { Page, Request, Response } from '@playwright/test';

import { isNavigationFetch } from './navigationFetches';

/** A router prefetch of a page segment (a parallel slot's carries an `@`) */
const pageSegment = (request: Request): string | undefined => {
  const segment = request.headers()['next-router-segment-prefetch'];
  return segment?.endsWith('/__PAGE__') ? segment : undefined;
};

const pathOf = (request: Request) => new URL(request.url()).pathname;

/**
 * Next's `instant()`, failing fast where it would hang. When the tap's own
 * page-segment request fails while the lock holds, the navigation can't
 * commit until the release, so the scope's `waitForURL` ran into the test
 * timeout with nothing to say (profile.spec's Stats tab, calendar.spec).
 * Here the scope fails as soon as the router then asks for the real render,
 * naming the failed request. A segment that failed before the lock, or was
 * still in flight at it, is fetched again on the tap and the navigation
 * commits (probed 5 Dec), so only failures under the lock count.
 */
export async function instant<T>(
  page: Page,
  fn: () => Promise<T>,
  options?: Parameters<typeof nextInstant>[2],
): Promise<T> {
  const failed = new Map<string, string>();
  let trip: (error: Error) => void = () => {};
  const tripped = new Promise<never>((_, reject) => {
    trip = reject;
  });
  const onResponse = (response: Response) => {
    const segment = pageSegment(response.request());
    if (!segment) return;
    const path = pathOf(response.request());
    if (response.status() >= 400) {
      failed.set(path, `${response.status()} for ${segment}`);
    } else {
      failed.delete(path);
    }
  };
  const onRequestFailed = (request: Request) => {
    const segment = pageSegment(request);
    if (!segment) return;
    const reason = request.failure()?.errorText ?? 'no answer';
    failed.set(pathOf(request), `${reason} for ${segment}`);
  };
  const onRequest = (request: Request) => {
    if (!isNavigationFetch(request)) return;
    const path = pathOf(request);
    const reason = failed.get(path);
    if (!reason) return;
    trip(
      new Error(
        `destination prefetch failed after lock: ${reason} (${path}); without it the navigation can't commit until instant() releases the lock`,
      ),
    );
  };
  return nextInstant(
    page,
    async () => {
      // Listening from inside the scope: the lock is held from here on
      page.on('response', onResponse);
      page.on('requestfailed', onRequestFailed);
      page.on('request', onRequest);
      try {
        const run = fn();
        // the race below still gets its result; this keeps the orphan quiet
        // once the tripwire has won
        run.catch(() => {});
        return await Promise.race([run, tripped]);
      } finally {
        page.off('response', onResponse);
        page.off('requestfailed', onRequestFailed);
        page.off('request', onRequest);
      }
    },
    options,
  );
}
