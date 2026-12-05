# E2E

Run through `pnpm agents:e2e` (`tools/agents/README.md`); before a push to main, `pnpm agents:gate` runs the checks, this suite and the slow placeholder pass in one go. Checks measure relatively (`helpers/viewport.ts`).

`E2E_CLASSIC_SCROLLBARS=1 pnpm agents:e2e` renders as CI does (`e2e-suite.yml` sets it): Chromium draws a classic 15px scrollbar instead of the Mac's overlay one. Without it on a machine with classic scrollbars (the runner), Playwright's `--hide-scrollbars` leaves the page reserving the gutter while `clientWidth` reads the whole window, which no browser does.
Run it before pushing a layout check: a spec that passes only without it measures the machine, not the page.

`E2E_SLOW=1 E2E_CLASSIC_SCROLLBARS=1 pnpm agents:e2e -- e2e/<spec>.ts --repeat-each=10` runs as slow as a GitHub macOS runner, to reproduce a runner-only failure: Chromium and `next start` run at macOS's background QoS (`e2e/slow/clamped.sh`: the efficiency cores at low priority; `E2E_SLOW_CLAMP=utility` for less), with two workers (`E2E_SLOW_WORKERS`) and three times the timeouts. A check that only fails there waited for a time or a frame count instead of the state it needs. A failed CI shard uploads its traces and screenshots as the `e2e-results-<os>-N` artifact (`pnpm exec playwright show-trace <zip>`); locally `agents:e2e` copies a failed run's `test-results` to `.tvseries-agents/e2e-failures/` (path printed; the last 20 runs) before the next run clears them.

CI runs the `chromium` project on Linux and the `chromium-macos` and `webkit` projects on macOS (`e2e-suite.yml`). `chromium-macos` holds the specs that measure a placeholder against text as macOS sets it (`MACOS_TEXT` in `playwright.config.ts`): Linux wraps and sizes text differently. A new spec of that kind goes in that list; anything else must pass on both.

`page-weight.spec.ts` holds every route's first-load JS and the main pages' HTML and RSC payloads (gzip) to `page-weight.json`, on the build the suite makes. A route that grows past its slack fails, and so does a script win until the baseline is lowered; an intended change is recorded with `PAGE_WEIGHT_UPDATE=1 pnpm agents:e2e -- e2e/page-weight.spec.ts --project=chromium` and the file committed with it.

## What belongs here

The browser suite covers what only a real browser can show. It should be green on every run.

- **Keep:** user journeys (sign in, mark, Undo, import, search, navigate and Back), routing, outages and security headers, and regression tests for real bugs that only a browser reproduces, with the bug named in the test.
- **Don't add:** frame sampling, timing or settle waits, exact-pixel checks, or page × width matrices. They failed far more often for the machine than for the app. When a layout rule matters, put it in a unit test, or in one representative browser check that measures relatively.
- **Prefer unit tests** (Vitest, next to the code) for rules: marking, dates, counts, permissions, import parsing. A test earns its place only if it fails when something real breaks. Don't pin class lists or internals.
- **Wait for state, never for time** (nor a frame count): `layoutSettled` for a page that should be still, `watchRequests` (`helpers/network.ts`) for the requests a check depends on.
- **No image leaves the machine.** Specs import `test` and `expect` from `helpers/test.ts`: every context answers the fixtures' TMDB-shaped image URLs with TMDB's 404 locally; a spec that needs one to load answers it with `context.route` (`helpers/png.ts`).
- **`instant` comes from `helpers/instant.ts`**, not `@next/playwright` (lint enforces it): when the tap's page-segment request fails under the lock, the navigation can't commit until the release, and the test fails at once with `destination prefetch failed after lock: <status> …` instead of hanging until its timeout.
- Placeholder parity (the first paint matches the loading skeleton): one check per page type is enough.
- A layout check runs at one phone and one desktop width per page kind. Add another width only where a bug was, and name it.
- A WebKit twin (`*.webkit.spec.ts`) only where Safari behaves differently and it has bitten us: focus on click, sheets, scroll anchoring.
- The stub API (`stub-api/`) holds only what the remaining journeys need. Every route it fakes is another copy of the API to keep in sync.
