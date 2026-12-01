# tvseri.es extension (Chrome, MV3)

Connects streaming services (Netflix, Prime Video, Disney+, HBO Max, Paramount+, Apple TV+, BBC iPlayer) to a
tvseri.es account. The extension hands the service's browser session to
tvseri.es once, against a short-lived code the site minted; sync then runs
on the server. Nothing is sent before the viewer presses Continue on the
service's consent screen in the popup, except the code itself (see
Consent). The extension never syncs by itself; it keeps only each
service's last good link, for the popup and the toolbar icon, and why the
last link failed until the popup has said so.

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
(`chrome.runtime.sendMessage(EXTENSION_ID, message)`); preview stages
(`pr-N`) can't. The worker also checks `sender.origin` and posts only to
its own site, never to one a message names. A malformed message, or one
from any other site, gets no reply.

| Message | Reply |
| --- | --- |
| `{ type: 'ping' }` | `{ installed: true, services, version }`: the service ids this version can connect (Disney+ and Paramount+ from 0.5.0), so the site offers only those and asks an older build to update |
| `{ type: 'link', service, code }` | `{ ok: false, reason: 'pending-consent' }`, at once |
| `{ type: 'cancel', code }` | `{ ok: true }`: drops the waiting request with that code (the card's Cancel) |
| `{ type: 'request-state', code }` | `{ state }`: `waiting`, `declined` (Cancel in the popup) or `gone` (linked, expired or replaced) |

The popup talks to the worker; only the extension's own pages, with a
four-digit code and a known service, get a reply:

| Message | Reply |
| --- | --- |
| `{ type: 'check', code, service }` | `{ ok: true, username }` or `{ ok: false, reason }` (`bad-code`, `rate-limited`, `unavailable`). POSTs only the code to `/api/connections/<service>/link/check` |
| `{ type: 'link', code, service }` | `{ ok: true, profile }` or `{ ok: false, reason }` |

A `link` from the site sends nothing. The worker keeps it as the pending
request in `chrome.storage.session` (never on disk) and calls
`chrome.action.openPopup()` without a user gesture, which Chrome allows
since 127. Chrome opens it only in the active window, and refuses while
that window isn't focused or another popup is open. A newer request
replaces an older one, and one older than five minutes (the code's life,
`LINK_CODE_LIFETIME_MS`) is dropped. If the popup can't open, the request
waits and the popup shows it first when next opened. A link drops it.

The reply comes at once because the worker may be stopped while the popup
waits, and the site gives up after 20 seconds. The card shows "Confirm in
the extension" and polls its connection status for the outcome; why a
link failed shows in the popup only. Builds from before the consent screen
replied with the link's own result; the site still accepts that.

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
| `scripting` + `https://www.disneyplus.com/*` | Read the Disney+ sign-in the site keeps in its own storage, once, when you press Continue in the popup. Reads it in an open disneyplus.com tab; when none is open, or the open one can't be read (Chrome put it to sleep), opens disneyplus.com in a background tab and closes it after. Reads only the refresh token and the open profile's id; nothing on the page changes. |
| `cookies` + `https://api.hbomax.com/*`, `https://*.api.hbomax.com/*` | Read the HBO Max session to send it once. Only HBO Max's sign-in domain, not its website. No content scripts. |
| `cookies` + `https://www.paramountplus.com/*`, `http://www.paramountplus.com/*` | Read the Paramount+ session to send it once. Only www, where its sign-in cookies live (host-only), not the rest of paramountplus.com. The http grant too: its session cookie isn't Secure, and Chrome gives an extension a cookie only with the permission for the cookie's own scheme. No content scripts, and nothing is ever sent over http. |
| `cookies` + `https://tv.apple.com/*` | Read the Apple TV session to send it once. No content scripts. |
| `cookies` + `https://bbc.co.uk/*`, `https://*.bbc.co.uk/*` | Read the BBC account session to send it once. No content scripts. |
| `storage` | Each service's last good link and the service left open; in session storage, the site's waiting request, why the last link failed, and the background tab opened for a Disney+ read, until it closes. |
| `https://www.tvseri.es/*` | POST the link and its check (`/api/connections/<service>/link` and `/link/check`). |
| `http://localhost:3000/*` (dev copy only) | Replaces the line above in `dev-build/`'s manifest. |

No `tabs` permission, no browsing history, no `<all_urls>`. The only script
the extension runs in a page is the Disney+ read above, in a disneyplus.com
tab, on Continue.

## Results

The link POST gives up after 25 seconds (`unavailable`). Results are
written under a Web Lock shared by the popup and the worker, so two writes
never drop each other's change. A failed link never replaces a good one
(the site's connection may still be fine): the worker keeps its reason
apart, in session storage, and the popup says it once, on that service's
code screen, in case it closed before the reply. The popup has copy for
`bad-code`, `rate-limited`, `signed-out`, `test-read-failed` and
`unavailable`, and for two of its own from the Disney+ read: `no-profile`
(signed in, no profile picked yet) and `site-not-loaded` (its tab didn't
load in 12 seconds, or left disneyplus.com). Any other reason shows
"Couldn't connect. Try again." A Continue pressed again while a link
runs joins it (the first POST spends the code), and a background tab a
stopped Disney+ read left open is closed before the next one opens.

## The toolbar icon

The icon lights up when this browser has linked a service, read from the
stored results. It isn't live status: the extension has no tvseri.es
session to ask, so disconnecting on the site doesn't unlight it. "Use
another code" in the popup clears it.

The manifest's `icons` (extensions page and store) use the `active` set,
the brand mark. Only the toolbar icon switches between `idle` and
`active`.

## Layout

| File | What it is |
| --- | --- |
| `manifest.json` | MV3, the permissions above |
| `background.js` | The service worker: pending requests, the link POST, the toolbar icon |
| `consent.js` | The consent sentence, the code's shape and the pending request's life |
| `origins.js` | The build's one site and the stored results, shared by the popup and the worker |
| `services.js` | The services: names, cookie domains, logos |
| `popup.html/js/css` | The service list, the consent screen and the results |
| `fonts/` | Inter (OFL), the site's typeface |
| `icons/` | Toolbar icons `idle` (grey dot) and `active` (cyan dot), the logo and the service logos (the site's, from `apps/web/src/components/brand/logos`) |

The look follows the sign-in pages (`apps/auth/src/ui/css`). The icons are
the site's `icon.svg` with the dot recoloured; `logo.svg` is drawn from
`LOGO_PATH` in `@tvseri.es/constants`. There is no build step, so
regenerate them if either changes (`rsvg-convert -w 128 icons/active.svg`).

The route contract lives in `packages/schemas` (`connections`). The API
endpoints are `POST /me/connections/link-code` (signed in) and the public,
code-bound `POST /connections/<service>/link` and
`POST /connections/<service>/link/check`, reached through the web's route
handlers.

## Adding a service

An entry in `SERVICES` (`services.js`), its host permissions in the
manifest, and a link route on the site. Results are stored per service, so
each links on its own. A service whose sign-in isn't in cookies (Disney+)
gets a `storageOrigin` instead of a cookie domain, and a reader in
`background.js` that returns only what the server needs from the site's
storage; the link posts it as `storage`, with an empty jar.
`extensionDrift.test.ts` (`apps/web/src/app/(site)/settings/_lib/services`)
checks the extension's copies against the site's: the service ids and their
order, names and sign-in sites, cookie domains (or storage origins) against
host permissions, `scripting` only while a storage service needs it, the
code's shape and its life.
