import { expect, type Page, type Request } from '@playwright/test';

import { untilStable } from './viewport';

/** The page's fetches: RSC prefetches and renders, API reads, server actions */
const isFetch = (request: Request) =>
  request.resourceType() === 'fetch' || request.resourceType() === 'xhr';

/** A server action: the page's writes */
export const isAction = (request: Request) =>
  request.method() === 'POST' && Boolean(request.headers()['next-action']);

/**
 * Watches the page's requests that `match` from now on (call it before the
 * navigation or action whose requests matter). `settled()` waits for the
 * state a check needs: every one sent has answered (at least `atLeast`
 * sent), and none has started for 500ms. Unlike `networkidle`, an image or
 * a stream that stays open doesn't count, and the wait names what it waits
 * for.
 */
export function watchRequests(page: Page, match = isFetch) {
  const open = new Set<Request>();
  let sent = 0;
  page.on('request', (request) => {
    if (match(request)) {
      open.add(request);
      sent += 1;
    }
  });
  const close = (request: Request) => {
    open.delete(request);
  };
  page.on('requestfinished', close);
  page.on('requestfailed', close);
  return {
    async settled({
      atLeast = 0,
      timeout,
    }: Readonly<{ atLeast?: number; timeout?: number }> = {}) {
      await expect
        .poll(() => sent >= atLeast && open.size === 0, {
          message: 'the page’s requests never all answered',
          timeout,
        })
        .toBe(true);
      // quiet only while nothing is open: a request that opens meanwhile
      // restarts the wait (a changing value) instead of failing it
      await untilStable(async () => (open.size === 0 ? sent : Date.now()), {
        message: 'the page kept sending requests',
        quietMs: 500,
        timeout,
      });
    },
  };
}
