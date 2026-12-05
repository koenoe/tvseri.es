import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

import {
  checkWeights,
  firstLoadJs,
  type PageWeights,
  UPDATE_COMMAND,
  updateWeights,
} from './helpers/pageWeight';
import { type StubViewer, signInAs } from './helpers/session';
import { type APIRequestContext, expect, test } from './helpers/test';

/**
 * The page-weight ratchet, on the build the suite already made: each route's
 * first-load JS (gzip, from `next build`'s route stats) and the main pages'
 * HTML and RSC payloads (gzip, from this server), signed in and out, held to
 * `page-weight.json` (`helpers/pageWeight.ts` has the tolerances). The build
 * has Next's testing API compiled in, as every e2e build does: the baseline
 * comes from the same build, so the two compare like for like.
 */

const WEB = join(import.meta.dirname, '..');
const BASELINE = join(import.meta.dirname, 'page-weight.json');

/**
 * Every page kind, as its usual viewers see it. Home changes with the day
 * (the feature and toy of the day), so it is measured on one pinned day
 * (`/dev/home?day=`, the e2e build's); the calendar shows this month, so only
 * its scripts are held.
 *
 * A page rendered whole per request (`/dev/home?day=`, a stats year) has HTML
 * that depends on the server's history: the same stats page was 126 kB on a
 * fresh build and 91 kB on one that had served before (more of its parts
 * streamed after their placeholders on the first). Only its RSC payload is
 * held.
 */
const PAGES: ReadonlyArray<
  Readonly<{
    html?: false;
    path: string;
    viewers: ReadonlyArray<StubViewer | null>;
  }>
> = [
  { html: false, path: '/dev/home?day=2026-11-15', viewers: [null, 'alex'] },
  { path: '/discover', viewers: [null, 'alex'] },
  { path: '/136315/the-bear', viewers: [null, 'alex'] },
  { path: '/person/17419/bryan-cranston', viewers: [null, 'alex'] },
  { path: '/genre/crime', viewers: [null, 'alex'] },
  { path: '/u/alex', viewers: [null, 'alex'] },
  { path: '/u/alex/library/watching', viewers: ['alex'] },
  {
    path: '/u/marathonwatcher-2026/history',
    viewers: ['marathonwatcher-2026'],
  },
  { html: false, path: '/u/lena/stats/2026', viewers: [null] },
  { path: '/settings', viewers: ['alex'] },
];

const gzipBytes = (body: Buffer) => gzipSync(body).length;

/** The first-load JS of every route `next build` lists */
function measureScripts(): Record<string, number> {
  const stats = JSON.parse(
    readFileSync(
      join(WEB, '.next/diagnostics/route-bundle-stats.json'),
      'utf8',
    ),
  );
  const sizes = new Map<string, number>();
  return firstLoadJs(stats, (path) => {
    const known = sizes.get(path);
    if (known !== undefined) {
      return known;
    }
    const size = gzipBytes(readFileSync(join(WEB, path)));
    sizes.set(path, size);
    return size;
  });
}

/** The page's HTML and its RSC payload (a client navigation's), as gzip */
async function fetchDocument(
  request: APIRequestContext,
  path: string,
  who: string,
) {
  const html = await request.get(path, { maxRedirects: 0 });
  expect(html.status(), `${path} ${who}`).toBe(200);
  // Next answers a bare RSC request with a redirect to its cache-busting
  // `_rsc` URL: followed, as the router's own request would be
  const rsc = await request.get(path, { headers: { RSC: '1' } });
  expect(rsc.status(), `${path} ${who} (RSC)`).toBe(200);
  expect(rsc.headers()['content-type']).toContain('text/x-component');
  return {
    html: gzipBytes(await html.body()),
    rsc: gzipBytes(await rsc.body()),
  };
}

/**
 * From the page's second request: the first after a start came out heavier
 * (the stats page's HTML 129 kB, then 126 kB), and whether another spec asked
 * first is the shard's luck
 */
async function measureDocument(
  request: APIRequestContext,
  { html, path }: Readonly<{ html?: false; path: string }>,
  who: string,
): Promise<ReadonlyArray<readonly [string, number]>> {
  await fetchDocument(request, path, who);
  const sizes = await fetchDocument(request, path, who);
  const rsc = [`rsc ${path} ${who}`, sizes.rsc] as const;
  return html === false ? [rsc] : [[`html ${path} ${who}`, sizes.html], rsc];
}

/** In key order, so the baseline's diff reads as a short one */
const sorted = (weights: Readonly<Record<string, number>>) =>
  Object.fromEntries(
    Object.entries(weights).sort(([a], [b]) => a.localeCompare(b)),
  );

test('every page stays within its page-weight baseline', async ({
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  const documents = await Promise.all(
    PAGES.flatMap((page) =>
      page.viewers.map(async (viewer) => {
        if (!viewer) {
          return measureDocument(request, page, 'signed out');
        }
        const context = await browser.newContext();
        try {
          await signInAs(context, viewer);
          return await measureDocument(context.request, page, `as ${viewer}`);
        } finally {
          await context.close();
        }
      }),
    ),
  );
  const measured: PageWeights = {
    documents: sorted(Object.fromEntries(documents.flat())),
    firstLoadJs: sorted(measureScripts()),
  };

  const baseline: PageWeights = JSON.parse(readFileSync(BASELINE, 'utf8'));
  if (process.env.PAGE_WEIGHT_UPDATE) {
    const next = updateWeights(baseline, measured);
    writeFileSync(BASELINE, `${JSON.stringify(next, null, 2)}\n`);
    return;
  }
  const verdict = checkWeights(baseline, measured);
  expect(verdict.ok ? '' : verdict.report, UPDATE_COMMAND).toBe('');
});
