# tvseri.es extension (Chrome, MV3)

Connects streaming services (Netflix, Prime Video, Disney+, HBO Max, Paramount+, Apple TV+, BBC iPlayer) to a
tvseri.es account. The extension hands the service's browser session to
tvseri.es once, against a short-lived code the site minted; sync then runs
on the server. No service's session is sent before the viewer presses
Continue on the service's consent screen in the popup (only the code is
checked, see Consent), or for a Sync now (see Sync now); the one other
request, which carries only the site's own cookie, asks tvseri.es which
services the member has connected. The extension never syncs by
itself. What the popup and the toolbar icon show is the site's word (see
Connected services): the signed-in member's services, from whichever
computer they were linked. Of its own it keeps only each service's last
good link from this browser (and the tvseri.es account it went to), for
Sync now, and why the last link failed until the popup has said so.

Disney+ is a manual-sync service (`MANUAL_SYNC_SERVICES` in
`packages/schemas`): Disney's token service refuses every data-centre
address, so tvseri.es's servers can't renew its sign-in. The extension
renews it in a disneyplus.com tab and hands over only the access token that
gives, which lasts about four hours (the server reads its expiry off the
token; the site's own is handed over instead while it has half an hour
left); the server syncs with it straight away and lets it go when the run
ends. There is no nightly Disney+ sync: the member presses Sync now on its
card each time.

## Load it (development)

1. `pnpm dev`. Before `next dev` it writes `apps/extension/dev-build/`
   (gitignored): this folder with its site moved to `http://localhost:3000`
   (`writeDevExtension` in `apps/web/src/lib/extension/extensionZip.ts`).
2. `chrome://extensions` → Developer mode → **Load unpacked** →
   `apps/extension/dev-build`. Not this folder, and not the store's
   install: both talk to www.tvseri.es only. The dev copy is named
   "tvseri.es (localhost)", its toolbar icon has a pink ring
   (`dev-icons/`, never in the store package) and its consent screen says
   "Sends to localhost:3000".
3. On the site: Settings → Connected apps → **Connect Netflix**. The card
   shows a four-digit code, hands it to the extension, and the popup opens
   on the consent screen with the code filled in. Press Continue. Or open
   the popup, pick the service and type the code.

The dev copy is only rewritten when `pnpm dev` (or
`node apps/web/scripts/extension-zip.ts --dev`) runs. After changing the
extension, run it again and press reload on `chrome://extensions`.

## One site per build

Every build talks to one site: `SITE_ORIGIN` in `origins.js`. The source
and the store package use `https://www.tvseri.es`. The dev copy rewrites that line to
`http://localhost:3000`, swaps the manifest's www patterns for localhost's
and changes the name; the `key` stays, so the extension id is the same.
There is no runtime choice of site.

## Talking to the site (`externally_connectable`)

Only the build's site may message the extension
(`chrome.runtime.sendMessage` to each of `EXTENSION_IDS`, in
`apps/web/src/lib/extension/extension.ts`); preview stages
(`pr-N`) can't. The worker also checks `sender.origin` and posts only to
its own site, never to one a message names. A malformed message, or one
from any other site, gets no reply.

| Message | Reply |
| --- | --- |
| `{ type: 'ping' }` | Asks the site for the member's services again (Connected services), then `{ installed: true, services, syncs, version }`: the service ids this version can connect (Disney+ and Paramount+ from 0.5.0), so the site offers only those and asks an older build to update; `syncs` (from 0.5.4) the manual-sync ones it renews in their own tab, without which the site asks for an update before Connect or Sync now |
| `{ type: 'link', service, code }` | `{ ok: false, reason: 'pending-consent' }`, at once. The same code and service again (the card's "Open it again") only reopens the popup: the request keeps its time |
| `{ type: 'sync', service, code }` (from 0.5.4) | A manual-sync service's Sync now, its code minted to run the sync. `{ ok: false, reason: 'syncing' }` when it goes without Continue (below), else `pending-consent` as a `link`, the popup titled "Sync Disney+?". Sent only from the card's Sync now press |
| `{ type: 'cancel', code, expired? }` | `{ ok: true }`: drops the waiting request with that code (the card's Cancel). `expired: true` (from 0.5.3) says the card's code ran out: the request is kept as `gone`, and an open popup goes back to its list saying the code expired instead of closing |
| `{ type: 'request-state', code }` | `{ state, phase, reason? }`, below |

`request-state` answers where the request with that code stands. `phase`
(from 0.5.3; `REQUEST_PHASES` and `requestState` in `consent.js`):

| `phase` | Means | `state` |
| --- | --- | --- |
| `waiting` | Held; the popup isn't showing it (not opened, or closed without a choice) | `waiting` |
| `open` | The popup is showing it | `waiting` |
| `sending` | Continue pressed (or a Sync now going without it), the link running | `waiting` while held |
| `failed` | The last link with it was refused; `reason` says why, an open string as the API's reasons pass through (`signed-out`, `no-profile`, `site-not-loaded`, `test-read-failed`, `rate-limited`, `bad-code`, `unavailable`, …). After `bad-code` the code is spent or expired and needs a new one; after the others it is still good and Continue can go again. While a link has failed, `open` doesn't show: the popup may or may not still be open | `waiting` while held, else `gone` |
| `linked` | Linked | `gone` |
| `declined` | Cancel in the popup | `declined` |
| `replaced` | A newer request (another code) took its place | `gone` |
| `gone` | Expired, or never heard of | `gone` |

`state` is the answer of 0.5.2 and before, unchanged, for a site that
reads only it: `waiting` while the extension holds the code, `declined`,
else `gone`. Each outcome is kept by its code for a code's life (five
minutes) in `chrome.storage.session`; older, it reads as `gone`, and a new
request clears its own code's record, so a later code with the same digits
never reads as declined. `waiting` and `open` come from the popup's port
(below): when Chrome stops the worker the port closes and the popup
connects again, so the answer may read `waiting` for a moment.
`apps/web/src/lib/extension/extensionWorker.test.ts` reaches every phase
and reads each answer as today's site does (`readRequestState`).

The popup talks to the worker; only the extension's own pages, with a
four-digit code and a known service, get a reply:

| Message | Reply |
| --- | --- |
| `{ type: 'check', code, service }` | `{ ok: true, username }` or `{ ok: false, reason }` (`bad-code`, `rate-limited`, `unavailable`). POSTs only the code to `/api/connections/<service>/link/check` |
| `{ type: 'link', code, service, username? }` | `{ ok: true, profile }` or `{ ok: false, reason }`. `username`: the tvseri.es account the check named, kept with the result for the next Sync now; a sync running without Continue is joined, not sent twice |
| `{ type: 'connections' }` (no code) | `{ ok: true }` once the site's answer is stored: the popup opening asks for it (Connected services) |
| Port `popup` (`chrome.runtime.connect`), posting `{ showing: code \| null }` | The site request the popup shows (`open`); the port closing is the popup closing |

A `link` from the site sends nothing. The worker keeps it as the pending
request in `chrome.storage.session` (never on disk) and calls
`chrome.action.openPopup()` without a user gesture, which Chrome allows
since 127. Chrome opens it only in the active window, and refuses while
that window isn't focused or another popup is open. A newer request
replaces an older one, and one older than five minutes (the code's life,
`LINK_CODE_LIFETIME_MS`) is dropped. If the popup can't open, the request
waits and the popup shows it first when next opened; the toolbar button
carries a badge meanwhile. A link drops it.

Nothing between the card and the popup needs closing by hand. Cancel in
the popup declines the request and closes it. The site's Cancel closes a
popup showing that request, unless it is mid-link; if that link then
fails, the popup goes back to the list with "Cancelled on tvseri.es." for
two seconds. A request whose code runs out while it shows (the card's
`cancel` with `expired`, or the popup's own clock) goes back to the list
with "That code expired. Get a new one on tvseri.es.": the viewer did
nothing, so the popup says why rather than vanishing. A site request that
links shows "<service> is linked" with only "Closing in a moment" under
it and a 2px cyan bar filling for three seconds (the site's card shows the same result), then the popup closes and
next opens on the list; a Continue made with the keyboard never closes it;
a touch or a key keeps it open (the note and bar
go, All services and Use another code come back), and a code typed by
hand keeps the done screen. On a request's screen "All services" is
hidden: Cancel is the way back.

Screens swap as the site's cards do: the new one rises 6px and fades in
over 200ms on the site's ease-out curve, as a CSS transition (a swap cut
short turns back smoothly), not while the popup opens. Reduced motion
keeps the fade without the rise; the closing bar still fills, as it shows
time, not motion. The list's note is a little tighter than the service
screen's, so two lines of it over the seven rows stay inside Chrome's
600px popup.

The reply comes at once because the worker may be stopped while the popup
waits, and the site gives up after 20 seconds. The card shows "Confirm in
the extension", asks `request-state` while its code lives and polls its
connection status for the outcome; from 0.5.3 `phase` tells it why a link
failed too. Builds from before the consent screen
replied with the link's own result; the site still accepts that.

## Connected services

The popup's list, a service's screen and the toolbar icon show what
tvseri.es says once it has answered, not what this browser did: a service linked on another
computer shows as linked here, one disconnected on the site doesn't. The
worker GETs `/settings/connections` with the site's own cookie (`credentials:
'include'`; the host permission makes the request same-site, so the
`SameSite=Lax` session cookie goes), and keeps the answer in
`chrome.storage.local` (`connections`, `CONNECTIONS_KEY` in `origins.js`)
only so the popup paints at once; the popup repaints when the new answer
lands. It asks:

- as the popup opens, every time;
- when a tvseri.es page pings it (Connected apps, Streaming services, the
  extension page, and each time such a tab shows again), at most once a
  minute;
- after a link, and as the browser starts or the extension installs or
  updates.

The site answers each service as linked (with its line in Your services'
words, `problem` for one to fix, and the profile), not linked, or `null`
when its status didn't load, and says whose answer it is (`account`). A
`null` keeps what the same member's last answer said; another member
signed in on this browser replaces it whole. Only a 200 replaces this
browser's own links. Before the first, and after a 401 (no session cookie
reached the site: none, or Chrome didn't send it, as with third-party
cookies blocked), the list, a service's screen and the icon show the links
this browser made, as 0.5.5 did ("Linked from this browser"); a 401 adds
"Sign in to tvseri.es to see every computer's connections." over the list,
and drops the last member's answer. An outage keeps the last answer, and so
does an expired session (a 503, not a 401): the route never refreshes one,
as a refresh rotates the session's refresh token and Chrome documents
sending the cookie on this fetch but not keeping a new one, so a dropped
one would sign the member out. The next tvseri.es page refreshes it as
usual, and its ping asks again. A service screen the viewer hasn't touched
turns when the answer disagrees with it; one with a code being typed is
left alone. The route
is `apps/web/src/app/(site)/settings/connections/route.ts`; the words come from
`extensionConnections` beside the site's own `rowSyncFacts`.

The answer never stands in for consent: a Sync now goes without Continue
only for the account this browser's own Continue linked the service to
(Sync now).

## Consent

One screen per service, however the code came in: "Connect <service>?",
the sentence from `disclosure()` in `consent.js`, the four code slots,
Cancel and Continue. From the site the slots arrive filled and focus goes
to the title, so the sentence is read first and a stray Enter doesn't
agree. The screen shows on every link, agreed before or not: it carries
the code to compare with the card.

A full code is checked first, and the line over Continue says "Links to
**<username>** on tvseri.es". Continue turns on only then, so a code
someone else sent (to have this history land in their account) never
links unseen. The check never spends the code, but a wrong code counts
against the link's hourly limit (ten per address). When the site can't be
reached, "Check again" asks once more; after a wrong code or the limit it
doesn't, as asking again would count.

Nothing records the agreement: the screen shows on every link.

## Sync now

A manual-sync service (Disney+) syncs only when the member presses Sync
now on its card. Each press mints a code whose link also runs the sync
(with the first sync's How far back), and hands it over as `sync`. That's
the lightest flow still safe, chosen over a consent screen on every press:

- **The press is the gesture.** The site sends `sync` only from the Sync
  now button, and only the build's one site may message the extension
  (`externally_connectable` and the worker's `sender.origin` check).
- **The account is checked every time, never skipped.** The worker asks
  the site whose account the code links to (`/link/check`, which never
  spends it) and goes on without Continue only when that's the account
  this browser linked the service to, as Continue's check named it then.
  Anything else (another account, a link from before 0.5.4, which kept no
  account, or none from this browser) gets the consent screen, titled
  "Sync Disney+?", with the code to compare.
- **It shows what's happening.** The popup opens (when Chrome lets it) on
  "Syncing Disney+" with the account it links to, then
  "Disney+ is syncing" and closes as after a link; the toolbar's title
  says "Syncing Disney+" meanwhile, with no badge, as nothing waits for the
  viewer. The card on the site shows the run.
- **It never switches profiles.** The API refuses a Sync now whose token
  reads another Disney+ profile than the connected one (`profile-changed`):
  that's Disconnect and Connect.
- **A failure asks for Continue.** The request then waits on the consent
  screen with why it failed, as a link's would, so the member can fix it
  (sign in, pick the profile) and press Continue.
- **One every ten minutes.** The API mints no Sync now's code within ten
  minutes of the last full sync, nor while one runs; the card says when.

## IDs

The Chrome Web Store item is `gnejijlljabmdidklojkipaflnpameok` (unlisted;
every Add to Chrome on the site goes to its listing). `manifest.json`
carries a public `key`, so an unpacked build (the dev copy) always has the
ID `midgpplaihphccejepaigffjjlbcjkmc`. The site asks the store's ID first,
then this one (`EXTENSION_IDS` in `apps/web/src/lib/extension/extension.ts`).
Keep the private key out of git. The store refuses uploads that contain
`key`, so the store package strips it.

## Publishing

Bump `version` in `manifest.json` and merge to main. The
`extension-publish` workflow builds the store package
(`node apps/web/scripts/extension-zip.ts --store`, written to
`apps/extension/store-build/`), uploads it through the Chrome Web Store
API and submits it for review. It skips with a notice while its
`CWS_*` secrets aren't set, or when the version didn't change; run it by
hand (workflow_dispatch) to retry a failed upload.

## Permissions

| Permission | Why |
| --- | --- |
| `cookies` + `https://netflix.com/*`, `https://*.netflix.com/*` | Read the Netflix session to send it once. No content scripts. |
| `cookies` + `https://primevideo.com/*`, `https://*.primevideo.com/*` | Read the Prime Video session to send it once. No content scripts. |
| `scripting` + `https://www.disneyplus.com/*` | Renew the Disney+ sign-in the site keeps in its own storage, when you press Continue in the popup or Sync now on tvseri.es (see Sync now). Runs in an open disneyplus.com tab; when none is open, or the open one can't be read (Chrome put it to sleep), opens disneyplus.com in a background tab and closes it after. In the tab it reads the stored refresh token and the open profile's id, asks Disney's own token service for a new access token as the site does (the page's fetch, so no other host permission; given up after 10 seconds), and returns only that access token, the session's country, whether the profile is a kids one and the profile's id. While the site's own access token has half an hour left and its session says the country and the kids flag, that one is returned instead and nothing is renewed. The refresh token never leaves the tab, and nothing on the page changes. When it fails, only why (`signed-out`, `no-profile`, `site-not-loaded`, `test-read-failed`) is posted with the code, so tvseri.es sees it. |
| `cookies` + `https://api.hbomax.com/*`, `https://*.api.hbomax.com/*` | Read the HBO Max session to send it once. Only HBO Max's sign-in domain, not its website. No content scripts. |
| `cookies` + `https://www.paramountplus.com/*`, `http://www.paramountplus.com/*` | Read the Paramount+ session to send it once. Only www, where its sign-in cookies live (host-only), not the rest of paramountplus.com. The http grant too: its session cookie isn't Secure, and Chrome gives an extension a cookie only with the permission for the cookie's own scheme. No content scripts, and nothing is ever sent over http. |
| `cookies` + `https://tv.apple.com/*` | Read the Apple TV session to send it once. No content scripts. |
| `cookies` + `https://bbc.co.uk/*`, `https://*.bbc.co.uk/*` | Read the BBC account session to send it once. No content scripts. |
| `storage` | The site's last answer about the member's services (Connected services), each service's last good link from this browser (with the tvseri.es account it went to, for Sync now) and the service left open; in session storage, the site's waiting request, how recent requests ended (by code, for five minutes), why the last link failed, and the background tab opened for a Disney+ renewal, until it closes. |
| `https://www.tvseri.es/*` | POST the link and its check (`/api/connections/<service>/link` and `/link/check`), and GET the signed-in member's connected services (`/settings/connections`) with the site's own sign-in cookie, so the popup and the toolbar icon show what's connected on the account, from any computer. Nothing is sent with that GET but the cookie. |
| `http://localhost:3000/*` (dev copy only) | Replaces the line above in `dev-build/`'s manifest. |

No `tabs` permission, no browsing history, no `<all_urls>`, and neither
0.5.4 nor the server-read connections ask for anything new. The only script the extension runs in a page is the Disney+
renewal above, in a disneyplus.com tab, on Continue or a Sync now.

## Results

The link POST gives up after 25 seconds (`unavailable`). Results are
written under a Web Lock shared by the popup and the worker, so two writes
never drop each other's change. A failed link never replaces a good one
(the site's connection may still be fine): the worker keeps its reason
apart, in session storage, and the popup says it once, on that service's
code screen, in case it closed before the reply. The popup has copy for
`bad-code`, `rate-limited`, `signed-out`, `test-read-failed` and
`unavailable`, `profile-changed` (a Sync now on another profile), and for
two of its own from the Disney+ renewal: `no-profile` (signed in, no
profile picked yet) and `site-not-loaded` (its tab didn't load in 12
seconds, or left disneyplus.com). Disney refusing the refresh token is
`signed-out`; any other failed renewal is `test-read-failed`. Any other
reason shows "Couldn't connect. Try again." A Continue pressed again while
a link runs joins it (the first POST spends the code), and a background tab
a stopped Disney+ renewal left open is closed before the next one opens.

## The toolbar icon

The icon lights up while the site says the signed-in member has a service
linked, from any computer, as of its last answer (Connected services), and
its title names them ("tvseri.es · Netflix, Prime Video connected"). Before
the site's first answer, and while it sees no session, this browser's own
links light it ("tvseri.es · Netflix linked"), as before. While a site request waits for Continue it also carries a
"1" badge in the site's cyan and the title "tvseri.es · Confirm
<service>"; both go with the request (linked, declined, cancelled,
replaced or expired). A Sync now running without Continue has no badge,
only the title "tvseri.es · Syncing <service>". The extension has no alarms, so a request that runs
out while the worker sleeps loses its badge when something next wakes it:
the site asking after it, the popup, or the worker's own timer. A
disconnect on the site unlights it at the site's next answer.

The manifest's `icons` (extensions page and store) use the `active` set,
the brand mark. Only the toolbar icon switches between `idle` and
`active`.

## Layout

| File | What it is |
| --- | --- |
| `manifest.json` | MV3, the permissions above |
| `background.js` | The service worker: pending requests, the link POST, the toolbar icon |
| `consent.js` | The consent sentence, the code's shape, the pending request's life and the `request-state` contract |
| `origins.js` | The build's one site and the stored results, shared by the popup and the worker |
| `services.js` | The services: names, cookie domains, logos |
| `popup.html/js/css` | The service list, the consent screen and the results |
| `fonts/` | Inter (OFL), the site's typeface |
| `icons/` | Toolbar icons `idle` (disabled off-white `tv.`) and `active` (white `tv` + cyan dot), the logo and the service logos (the site's, from `apps/web/src/components/brand/logos`) |

The look follows the sign-in pages (`apps/auth/src/ui/css`). The icons are
generated from the site's logo drawings (`node apps/web/scripts/generate-favicons.mjs`);
`logo.svg` is drawn from `LOGO_PATH` in `@tvseri.es/constants`. There is no
build step, so re-run the generator if either changes.

The route contract lives in `packages/schemas` (`connections`). The API
endpoints are `POST /me/connections/link-code` (signed in) and the public,
code-bound `POST /connections/<service>/link` and
`POST /connections/<service>/link/check`, reached through the web's route
handlers.

## Adding a service

An entry in `SERVICES` (`services.js`), its host permissions in the
manifest, and a link route on the site. Results are stored per service, so
each links on its own. A service whose sign-in isn't in cookies (Disney+)
gets a `storageOrigin` instead of a cookie domain, and a function in
`background.js` that renews it in the site's tab and returns only what the
server needs; the link posts it as `storage`, with an empty jar. A
manual-sync one (`MANUAL_SYNC_SERVICES` on the site) is marked
`manualSync: true`, a test checks; it must be a storage one.
`extensionDrift.test.ts` (`apps/web/src/app/(site)/settings/_lib/services`)
checks the extension's copies against the site's: the service ids and their
order, names and sign-in sites, cookie domains (or storage origins) against
host permissions, `scripting` only while a storage service needs it, the
storage services against the manual-sync ones, the Disney+ renewal's client
against the API's, the code's shape and its life.
