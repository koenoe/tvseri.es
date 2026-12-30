# CLAUDE.md

tvseri.es is a TV series tracker: what you've watched, where you are in a series, and when the series you follow continue. Discovery lives on Home and Discover. It's a pnpm + Turborepo monorepo in strict TypeScript, deployed with SST v4 on AWS (the web app runs on Vercel).

## Ownership

- Work as the owner, not as a guest. In the code that your task touches, merge duplicate code, fix the bugs you find, and change the structure when it's in the way. Don't add a new function beside an old one that does the same job.
- You maintain this code for the long term. Keep it secure, performant and accessible to WCAG 2.2 level AA.
- The user still sets the task and makes the product decisions. Make the engineering choices yourself, and say what you chose.
- Ownership doesn't lift any other rule: a destructive, hard-to-reverse or outward-facing action still needs the user's confirmation.
- A problem in code that the task doesn't touch gets reported, not fixed. Don't fix it until the user asks.

## Layout

```
apps/
  web/        Next.js 16 + React 19 frontend (Vercel)
  api/        Hono API on Lambda, plus the queue/stream/cron Lambdas in src/lambdas
  auth/       OpenAuth service (Sign in with Apple, Google OIDC and email OTP via SES, for every client)
  dashboard/  Internal admin dashboard: Vite, TanStack Router/Query, shadcn (dashboard.tvseri.es)
  extension/  Chrome extension (Manifest V3, plain JS): hands a streaming service's session to the server sync
  ios/        Native SwiftUI app for iPhone, Duo first: one Xcode project with two Swift packages, Core and Artwork (design spec: apps/ios/DESIGN.md)
packages/
  constants/          Shared constants, including CACHE_LIFE and its Cache-Control builder
  import/             Watch-history rows (one per streaming service) and title matching, for the web's CSV import and the API's sync
  schemas/            Valibot schemas and shared types
  utils/              Shared utilities
  kill-switch/        Budget kill-switch handlers
  typescript-config/  Shared tsconfigs; every package extends base.json
infra/        SST resources, loaded from sst.config.ts
tools/
  agents/     `pnpm agents:*`: shared ports, queued builds and e2e for parallel agents (tools/agents/README.md)
  load/       Load rig: the API in-process against a synthetic TMDB (`pnpm --filter @tvseri.es/load-rig load`)
```

Packages ship raw TypeScript. Apps bundle them directly, so there's no build step.

## Where rules live

The web is one client of the API; native apps will be others. A rule every client needs (a series' state, which shelf it sits on, the words that describe it) lives in `apps/api`, in `packages/*`, or in a server-safe module in `apps/web/src/lib`, never only inside a component. Modules listed in `apps/web/src/lib/serverSafe.test.ts` must import without React, Next or `'use client'`; add new ones there. Series data comes from TMDB: cache it, don't copy it into stores of our own.

Design rules (words, type, colour, layout, motion) are in `DESIGN.md`.

## Commands

```bash
pnpm install              # also runs `sst install`; pnpm is enforced (v12, Node 24)
pnpm dev                  # = sst dev: all services, web via Next dev server
pnpm format-and-lint      # biome check .
pnpm format-and-lint:fix
pnpm check-types          # turbo run check-types
pnpm knip                 # unused files/exports/deps (runs in CI)
pnpm test                 # turbo run test: Vitest in every package; the web's and the API's replay from cache when nothing they read changed
pnpm test:changed         # only the test files that a change since origin/main reaches (AGENTS_BASE=<ref> for another base)
pnpm --filter @tvseri.es/web e2e   # Playwright on a production build (port 3100): instant() navigation + redirects
```

The pre-commit hook runs `biome check --write` through lint-staged.

**Never run `sst deploy` or `sst remove`.** CI handles all deployments.

## Security

- Never read `.env` files, API keys or certificates, and never read screenshots or devtools output that show secrets (tokens, cookies, keys, `.env` values). UI checks in the browser (Tools) are fine.
- Secrets come only through `Resource.X.value` or `process.env`.

## Code style

Biome enforces formatting and most style (`pnpm format-and-lint:fix`). What it can't check:

- **No copy-paste.** Shared logic goes in `packages/*` (cross-app), a dedicated file in the app (app-wide), or a shared file in the feature folder. Check for existing code before writing new code.
- Unify by default: one shared component with variants; a place deviates only when its context needs it, as a commented override on the shared component, never a copy.
- **TypeScript**: narrow `unknown` rather than casting. Wrap object types in `Readonly<>`. Shared types live in `packages/schemas` and are exported from its barrel.

### React

- No inline computed props: assign to a variable before passing to JSX. Plain values, property reads, literals and a simple `a ? b : c` between plain values stay inline.
- `memo()` components set `displayName` before export.
- Split components past ~100 lines; avoid big JSX blocks.
- Avoid `useEffect` unless there's no alternative.
- Colocate code that changes together.

## apps/web

- **Cache Components is on** (`cacheComponents: true`). The `use cache` profiles in `next.config.ts` and every `Cache-Control` come from `CACHE_LIFE` in `@tvseri.es/constants`.
- Fetch data in Server Components. Avoid `cookies()`/`headers()` where they'd make a route dynamic for no reason.
- Watch the size of props serialised from RSC to client components.
- Request interception lives in `src/proxy.ts` (Next 16), not `middleware.ts`.
- **Auth**: sign-in is `apps/auth` (Google OIDC or an email code). Use `auth()` from `src/auth`, which resolves the OpenAuth session per context (`RSC`, `RouteHandler`, `Proxy`).
  - Only the proxy refreshes tokens (one refresh per refresh token per instance, `src/auth/refresh.ts`). OpenAuth rotates refresh tokens and RSC can't write the new cookie, so a refresh in RSC would sign the user out. RSC and route handlers only read the cookie the proxy forwards.
  - Route handlers read the session with `readRouteSession(req)` and must be in the proxy's matcher (`src/proxyMatcher.test.ts` checks). `auth()` and `getViewer()` share one token check (`verifySubject`, `src/auth/requestSession.ts`).
  - A session ends only when its cookie can't be decrypted, the auth server refuses the refresh token (`invalid_grant`), or `/me` says the account is gone (`AccountGone`). Any other failure keeps it for the next request.
  - The native app's door is `/api/app/*`: every handler is wrapped in `appRoute` (the viewer's own answers) or `publicAppRoute` (what anyone may read: the app works signed out, like the website), both in `app/api/app/_lib/appRoute.ts`. Every route but `/me` and the App Attest ones (`attestAppRoute`) also checks the token App Attest earned (`x-app-token`), as the config's `integrity.mode` says. They read a Bearer token issued to the `ios` client, never the cookie, so these routes stay out of the proxy's matcher (`proxyMatcher.test.ts`). They gate builds (426), answer `private, no-cache` with an ETag, and return data shaped by a strict schema in `packages/schemas/src/app/`. A public read never sees a viewer, so its answer is the same for everyone and the CDN keeps it for its `CACHE_LIFE` profile, or the life its answer names (Home's: `list`'s, never fresh past UTC midnight) (`Vary` on the build headers); a token that comes along must still be good (401). The viewer's parts are `appRoute`s at `…/me` (`/series/:id/me`, `/seasons/:season/me`, `/episodes/:episode/me`). A path no route claims gets the app's JSON 404 (`app/api/app/[[...path]]`), never the site's HTML not-found page.
  - The `__tvseries_user` display cookie is cosmetic: for display, pre-paint hints and starting a profile owner's reads early (`(profile)/_data/ownerHint.ts`), never for who the viewer is.
- Client state: Zustand. Animation: Motion. Styling: **Tailwind v4**, CSS-first, with the tokens in `src/app/globals.css` (`@theme`); merge classes with `cn()` from `@/lib/cn`. Tokens, components and motion: `DESIGN.md`.
- Use `next/font`/`next/script`. For above-the-fold `next/image`, use `loading="eager"`; use `priority` sparingly.

## apps/api

Hono on Lambda behind an SST Router (CloudFront), deployed as two functions with the same code and links: the edge sends the viewer's own writes to a write function (`infra/apiWriteRoutes.ts`; a new route needs a row in `test/apiBulkhead.test.ts`). A CloudFront viewer-request function requires `x-api-key` on every request (`infra/apiEdgeInjection.ts`, mirrored by `src/middleware/apiKey.ts`). The exceptions: OPTIONS; the dashboard's read-only routes with a Bearer token (GET/HEAD on the metrics; `DASHBOARD_ROUTES` in `@tvseri.es/constants`), which take only the dashboard's own admin sign-in (`requireAuthAdmin`: `aud` must be `dashboard` there); and POST on the scrobble webhook route with a `token` the edge finds in its KeyValueStore (media servers can't send the key; the route checks the token again).

Upstreams: TMDB (series data, watch providers via JustWatch), OMDb (IMDb ratings), MDBList (our curated lists only), Wikidata (a person's family and awards). Each has a circuit breaker and a per-instance budget or daily allowance (`src/lib/upstream`); answers are cached and served stale while they refresh.

`src/lambdas/` holds the non-HTTP handlers:

- DynamoDB stream subscribers: `watched` (lists, per-series summaries and what the member is watching now) and `follow`.
- The Plex scrobble.
- The streaming-service history sync, `connectionSync`: one resumable loop for every connected service, each read through its reader in `src/lib/connections/readers.ts`. The first sync is the member's own Sync now, from the day they choose ("How far back"); after it, `connectionSyncNightly` queues one a night that reads on from the last. It's the only function that may decrypt stored sessions.
- Notifications, `notify`: once a minute it tells whoever is due (9:00 what happened to them, 18:00 what they can watch, both on their own clock; followers and first syncs within the minute, by day). One rule: something changed for the member, and it is about the episode they would watch next. `src/lib/notify` decides (`plan.ts`, pure) and words it; the `Notifications` table keeps each member's phones, choices, what they were told and events still to tell. It goes straight to Apple, and does nothing without the push key.
- Queues for metrics, account deletion and import undo; dominant-colour extraction.
- Daily crons: watched-status validation, summary repair and a fresh read of followed series' facts, metrics aggregation, the nightly connection sync.

Each series in a member's Library sits on one shelf: Watching, Up to date, Watchlist, Stopped or Finished (`LIBRARY_SHELVES` in `packages/schemas/src/library-page.ts`, beside Favourites and All series). Snoozed and waiting-to-binge series stay on Watching, filtered by Status. `src/lib/listSync` decides the shelf; the `watched` stream and the daily watched-status job run it.

What a member is watching now, as others see it (Circle, the follow lists), is Up next's first series (`watchingNowOf`), stored per member (`src/lib/watchingNow.ts`): every write to In progress, prefs or summaries marks it out of date, the `watched` stream and the daily job work it out again, and it holds until UTC midnight or a snooze's end. A new writer of those inputs goes through `lib/db/list`, `lib/db/prefs` or `lib/rollups`, never straight to the table.

Every watched write stores where it came from (`source`, `WatchSource` in `packages/schemas/src/watch-source.ts`); older items get theirs from `watchSourceOf`, and History's `?from=` filter, the per-source counters and the members' views (`routes/user/watchedView.ts`, never `importId`) all follow it. A sync skips a match the viewer marked "Not this show" (`lib/db/connections/notThisShow.ts`).

## Infrastructure

- Region `eu-west-2`. AWS profiles: `tvseries-production` / `tvseries-dev`. Stages: `production`, `pr-{n}`, local.
- Global transforms in `sst.config.ts`: every Lambda is arm64/Node 24 with the AWS SDK bundled; every CloudFront distribution gets geo-blocking (`infra/blockedCountries.ts`), Origin Shield (except the dashboard's: internal and low-traffic, where it only adds cost) and HTTP/3.
- **SST links**: a Lambda can only use `Resource.X` if X is in its `link` array. If you forget the link, it fails at runtime with "Resource not found".
- The CloudFront budget kill switch (`infra/distributionDisabler.ts`) is deployed in production only.
- The web's firewall (Vercel WAF) is set in the Vercel dashboard, not in `infra/`: the repo is public, and the rules describe how scrapers are caught. Firewall changes need the user's approval.
- The budget is small and fixed. On Vercel, every request counts towards the CDN tier, link prefetches included, so weigh new routes and prefetching against it.

## CI/CD

A push to `main` deploys production (`deploy.yml`) after the same checks and Playwright suites as a PR (`gate.yml`, `e2e-suite.yml`). One deploy runs at a time and is never cancelled once running. Hotfix: cancel the push's run while it's still in e2e, then run the workflow by hand on `main` with `skip-e2e`.

`ios.yml` checks the iOS app (`apps/ios`): Core's Swift tests and a simulator build, on macOS only when `apps/ios/` or `contract/` changed. A PR's required `checks` waits for it; deploys skip a change only under `apps/ios/`. The app ships through Xcode Cloud, which listens for pushes to `main` itself; when it misses one, `ios.yml`'s `testflight` job starts the build (`apps/ios/scripts/start-build.mjs`).

Domains: `www.tvseri.es` (Vercel, primary); `tvseri.es` redirects to www via CloudFront; previews at `www.pr-{n}.dev.tvseri.es`. `api.`, `auth.` and `dashboard.tvseri.es` are on AWS.

## Testing

Vitest, test-first (the `tdd` skill): each package's `vitest.config.ts`, run by `pnpm test` (turbo). While working, run `pnpm test:changed`; CI runs every test of a package whose inputs changed. A web or API test that reads a file outside its package needs that file in `inputs` of the package's `turbo.json`, or a stale pass is replayed. Tests sit next to the code as `*.test.ts(x)` (`apps/api` keeps its route tests in `test/`, with an in-memory DynamoDB double); Node by default, `// @vitest-environment jsdom` for a test that renders React. Async Server Components are not unit-tested.

`contract/` is what the native apps decode in their own tests: each `/api/app/*` handler's test runs it against the stub API in-process and writes `contract/app/<endpoint>/<case>.json` (`expectContract`; only `vitest -u` rewrites one). `contract/push/` holds the notifications as a phone receives them, written by the API's sender test. `contract/app-future/` holds hand-written answers from a later server that must fail the strict schema here and decode in the app. Words that depend on "now" ("yesterday", "in 3 days") never ride in an answer: it carries the instant or the air day, and the app words it by the rules in `contract/rules/relative-date/`, which `app/api/app/rules.test.ts` writes from the real functions.

`apps/web/e2e` holds Playwright specs that run on `next build && next start` with Next's testing API (`EXPOSE_TESTING_API=1`) against a stub API and auth server (`e2e/stub-api`, `e2e/stub-auth`): one `instant()` test per route and entry point, placeholder parity, plus redirects as real no-follow requests. Never run `instant()` on `next dev`. CI runs Chromium on Linux, except the specs listed in `MACOS_TEXT` (`playwright.config.ts`: placeholders held against macOS's text), which run on macOS with WebKit.

Several agents share one machine through `pnpm agents:*` (`tools/agents/README.md`): `agents:serve`/`agents:stop` for servers on their own ports (`--stub` wires the stub API), `agents:e2e [-- e2e/<spec>.ts]` and `agents:heavy` queue builds and Playwright, `agents:checks` runs lint, types, knip, tests and the web build in one slot.

- **Seams (overrides the `tdd` skill's confirm step):** pick the seams under test yourself and list each with a one-line reason; ask only when a seam needs a new public interface or changes product behaviour.
- **Reviews report every real finding** (overrides caps or "fewer, high-conviction comments" in review skills such as `make-interfaces-feel-better`): rank by severity and confidence; "quick" narrows the scope, not the bar.

## Tools

- **grep.app**: real-world usage examples from public GitHub code.
- **Browser checks**: the Claude Chrome plugin against `http://localhost:3000` (`sst dev`). Never agent-browser, DevTools MCP or Playwright MCP.

## Skills

Always load these when working on React/frontend code:

- **vercel-react-best-practices**: React/Next.js performance.
- **vercel-composition-patterns**: component APIs, compound components, context.
- **make-interfaces-feel-better**: UI polish: motion, surfaces, typography, icons, hit areas.

Load these when the task touches their area (installed in `.claude/skills`; most sources in `skills-lock.json`):

- **next-dev-loop**: verify a web change in the running app (its `/_next/mcp` half; browser checks use the Chrome plugin).
- **next-cache-components-optimizer**, **next-partial-prefetching-optimizer**, **next-bundle-optimizer**: caching, prefetching and bundle work in `apps/web` (Cache Components and Partial Prefetching are already on).
- **hono**: `apps/api` routes and middleware.
- **valibot**: schemas in `packages/schemas` and validation.
- **amazon-dynamodb**, **aws-sdk-js-v3-usage**, **aws-serverless**: tables, SDK calls, Lambdas and queues.
- **turborepo**: pipeline and workspace config.
- **chrome-extensions**: the tvseri.es browser extension (Manifest V3, Chrome Web Store).
- Emil Kowalski's design-engineering skills (emilkowalski/skills):
  - **apple-design**, **gestures**, **choreograph**: motion and interaction design, on the web and in the iOS app's designs.
  - **animate**, **improve-animations**, **animation-performance**, **find-animation-opportunities**, **remove-animations**: motion on the web.
  - **mobile-native**, **break-ui**, **fix-layout-shift**: the web on phones, worst-case data, layout shift.
  - **write-swift**: writing Swift.
- **apple-hig** (dickwu/apple-design-skill): Apple HIG reviews of the iOS app's designs, iPhone Duo layouts included.
- ibelick's UI skills (ibelick/skills); **ui-skills-root** picks the smallest set for a task. Where they differ from this file (Tailwind defaults, Base UI or Radix primitives, "no animation unless asked"), this file wins: our own tokens, native `<dialog>` and Popover primitives, the shared motion vocabulary:
  - **baseline-ui**, **improve-ui**: spacing, hierarchy and type clean-ups; audits that end in verified fix plans.
  - **fixing-accessibility**, **fixing-motion-performance**, **fixing-metadata**: WCAG fixes, animation jank, page metadata and share cards.
  - **device-frames**, **photographing-software**, **filming-software**: device mockups, images and films of the app (App Store screenshots and previews).
  - **create-canvas**, **component-canvas**, **extract-taste**, **create-design-md**: exploration canvases and design docs (boards still go on the design canvases).
  - **session-reels**: reels of past agent sessions.
- Where a skill's examples use plain CSS or Motion, keep our tokens and `components/motion` pieces; never build a parallel set.

User-invoked only: `/improve-codebase-architecture`, `/grill-with-docs`, `/review-animations`.

## How agents work here

- **Self-review before reporting:** check your diff against the relevant skills (iOS: swiftui-pro, write-swift, apple-hig; web: the frontend skills above plus baseline-ui, fixing-accessibility, fixing-motion-performance), each API's official docs and this file; report what you checked and fixed.
- **iOS spec:** `apps/ios/DESIGN.md` wins over chat instructions: web production sets the look and behaviour, and the app embraces native iOS. Change the spec when a design decision changes. Before building any component or screen, read its web implementation in `apps/web` for its logic, states and edge cases, and port them; the board gives the look. Still unclear after the board, production and the code? Ask the owner; never ship a guess. If porting it would duplicate real logic (rules, ordering, wording, state), move that logic into the API (or a shared package) so both apps use it: straight to main after a local gate. If it instead needs a new way to share code across platforms (WASM or another mechanism, the agent's pick), that mechanism's first setup goes in its own PR.
- **iOS done:** a screen is done when a board-or-spec-vs-build screenshot pair per Duo pose shows no differences left. Never install on the owner's device without approval.
- **Heavy work:** one heavy job on the machine at a time (builds, simulators, gates, e2e), through `pnpm agents:heavy`, only when load is under 20.
- **Small web changes:** straight to main after a local `pnpm agents:gate`, with no PR (a PR builds an AWS preview stage); never while heavy work runs.
