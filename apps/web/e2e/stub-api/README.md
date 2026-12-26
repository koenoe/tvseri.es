# Stub API

A local stand-in for the API so pages render with realistic data without secrets or `sst dev`.

```bash
# terminal 1 (from apps/web)
STUB_API_PORT=3190 node e2e/stub-api/server.ts
# terminal 2
API_URL=http://localhost:3190 API_KEY=stub pnpm exec next dev --port 3101
```

- Every file in `fixtures/` exports `routes: readonly StubRoute[]` (see `types.ts`); add your own file per page or stream instead of editing a shared one. Shape bodies with the `@tvseri.es/schemas` types (`satisfies`), type-only imports; a write the API validates uses the API's own schema (`fixtures/settings/providerInput.ts`), so the stub refuses what the API refuses.
- The key must be `stub` (mirrors the API's `x-api-key` check). Unknown routes answer 404 JSON.
- `STUB_API_DELAY_MS=600` slows every response (pending states).
- `STUB_API_IMAGES=nologo` (no logos) or `one` (one backdrop, no logos) for the admin picker's sparse states.
- No auth: a local server without `SECRET_KEY` is always signed out.

## Show page locally

`fixtures/show.ts` serves the show page's data and viewer routes; `stub-auth` (see `../stub-auth/README.md`) signs viewers in and serves the images. Three terminals, from `apps/web`:

```bash
# 1. stub API
STUB_API_PORT=4116 STUB_ASSETS_URL=http://localhost:4216 node e2e/stub-api/server.ts
# 2. auth + images stub (STUB_IMG_DIR: a local, uncommitted folder of images; SECRET_KEY: a fake value, never a real secret)
SECRET_KEY=local-stub-only STUB_AUTH_PORT=4216 STUB_IMG_DIR=<folder with the local images> \
  node --conditions=react-server e2e/stub-auth/server.ts
# 3. the web app
API_URL=http://localhost:4116 API_KEY=stub AUTH_URL=http://localhost:4216 SECRET_KEY=local-stub-only \
  STUB_ASSETS_URL=http://localhost:4216 pnpm exec next dev --port 3116
```

Open `http://localhost:3116/136315/the-bear`. Image fields are `STUB_ASSETS_URL/img/<name>` URLs, or `''` without `STUB_ASSETS_URL`.

| Id | Show | Demonstrates |
| --- | --- | --- |
| 136315 | The Bear (`the-bear`) | 5 seasons, 47 episodes (8, 10, 10, 10, 9), all aired, ended; the default show |
| 900001 | The Bear, airing | Season 5 weekly: 41 of 47 out, next episode Fri 13 Nov 2026 (S05E04) |
| 900002 | The Long Run | 14 seasons, Season 7 has 200 episodes (Show all, "Go to season"); a long overview (the hero's three-line clamp and More) |
| 900003 | Evening Edition | 1,200 aired episodes in 24 seasons: the show mark answers 413, season marks work |
| 900004 | Harbour Lights | The median show (placeholder checks) |
| 900005 | Before the Premiere | Premieres Sun 15 Nov 2026: nothing aired, no stills (no prompt, no marks) |
| 900006 | Lantern Bay (`lantern-bay`) | Two seasons (6, 8) and three specials (season 0, served as `specials` like the API), the third out Thu 24 Dec 2026 (TMDB's next episode) |
| 930001, 930002, 930003 | Salt Flats, Greenfield Rovers, Morning Desk | Returning, Information's Next season: S04 probably 2027 (Low), no estimate (gaps of 11 to 41 months), dated S21 Thu Jan 28, 2027 (`fixtures/show/nextSeason.ts`); alex's calendar lists every No date yet case |

Your circle (`fixtures/show-circle.ts`): `alex`'s follows have The Bear (juno likes it, tamsin is watching it, oskar finished it, bea wants to watch it) and Harbour Lights (juno, oskar), with the levels of his Circle page; the other viewers follow no one there (nina's answers unavailable: no snapshot yet), but for `marathonwatcher-2026`, whose 20 closest (33-character usernames) all have The Bear: the long-name case. Put its pre-paint hint in place with `setCircleHint` (`e2e/helpers/session.ts`).

"Today" is fixed at 2026-11-12. Only Lantern Bay has specials; like the API, they sit beside `seasons` and never count in the show's totals, the show mark or the In progress / Watched lists.

### Viewers

| User | Id | Role | State |
| --- | --- | --- | --- |
| `alex` | `01STUBALEX0000000000000000` | user | The Bear: S1 and S2 watched (S2E3 without a date, S2E5 skipped), S3E1 to E4 watched (S3E3 without a date), E5 is Next up; favourited; first-tracking answered. Lantern Bay: the two aired specials only |
| `rae`, `kit` | (see `fixtures/show/store.ts`) | user | Spare viewers; show specs sign in as `alex` |
| `nina` | `01STUBNINA0000000000000000` | user | New: nothing tracked, the first-tracking prompt shows once her empty library is known on the browser (`setLibraryHint(context, 'nina', [])`; without a hint it is hidden for the page view) |
| `sam` | `01STUBSAM00000000000000000` | admin | The Bear: S1 and S2E1 to E3 watched; can use the admin image picker |

Sign in a headless context with `e2e/helpers/session.ts` (`await signInAs(context, 'alex')` before the first navigation), or by hand: `GET <auth stub>/__session?user=alex` returns the cookie value for `__tvseries_session` (`&format=json` gives `{ name, userId, value }`). `/__token?user=alex` returns a raw access token for curl:

```bash
A=$(curl -s "localhost:4216/__token?user=alex")
curl -H 'x-api-key: stub' -H "Authorization: Bearer $A" localhost:4116/me/library-ids
```

### State and rules

- **Isolation (the rule for specs)**: `signInAs(context, viewer)` gives the test its own copy of the whole stub state. The session it sets carries an `ns` claim named after the running test (and its repeat/retry); the stub API loads a private instance of every fixture module for that namespace (a resolve hook in `server.ts` tags imports with `?stubns=<ns>`), so marks, skips, favourites, lists, follows, settings, imports and Plex links start from the seeds and are visible to that test only. The copy is made on the namespace's first write (any request but `GET`/`HEAD`, `/__stub/*` included); until then it reads the shared copy, which is still the seeds (see the next rule). So a fixture's `GET` must never change state: a read that did would leak into every other test. Any number of tests may sign in as `alex` in parallel and write; nothing needs resetting and there are no per-spec twin viewers. Do not reset the stub from a spec.
- Shared state is read-only. A signed-in write (`POST`/`PUT`/`PATCH`/`DELETE` with a token) that carries no namespace (a session not made by `signInAs`, `curl` with a raw token) is rejected with 409, so a spec that forgets isolation fails loudly. Signed-out requests and build-time reads use the shared copy. One deliberate exception: `/admin/*` always uses the shared copy, because an admin pick is "for everyone" and the public shell reads it without a token; `admin-images.spec.ts` therefore runs in order, alone, and calls `POST /__stub/reset` itself. Run by hand (no namespace), the stub keeps state in memory per process: `curl -X POST -H 'x-api-key: stub' localhost:4116/__stub/reset` restores the seeds (`?user=rae` one viewer only). Hand-made sessions use `GET <auth stub>/__session?user=alex&ns=<name>` to pick a private copy.
- Authorisation follows the API: `/me/*` and `/user/:id/watched*` need a Bearer token (401 without one); `/user/:id/*` writes need the token's own id (401 otherwise, as `requireIsMe` does); batch items with another `userId` are 403; `/admin/*` is admin only (401 for others, as `requireAuthAdmin` does). The stub only decodes the token (it does not verify the signature).
- `GET /dominant-color?url=` also accepts the stub's own `/img/<name>` URLs (the real route takes TMDB URLs only) and returns a dark colour derived from the name.
- `in_progress` and `watched` lists are derived from the watched marks and skips at once, by the API's rule (Finished: every aired regular episode watched or skipped, one watched at least; the real ones follow a stream a moment later).
- The `?view=track` marks return what the API returns: the episode, or every watched episode of the season or show.
- Signed in: `issuer.ts` is a stub OpenAuth issuer for the invented viewers in `e2e/fixtures/home/viewer.ts` (`stub-user-nina`, a member; `stub-user-sam`, a new user). `pnpm agents:serve web --stub --auth home` starts it on the auth stub port (+1100) and gives the web `AUTH_URL` and a fake local `SECRET_KEY`. Get a session with `curl 'http://localhost:<auth port>/session?user=stub-user-nina'` and set its `cookie` value as the `__tvseries_session` cookie on `localhost` (curl: `-b "__tvseries_session=<value>"`). Use a fresh browser profile: the stub server drops real sessions.
- Shared helpers go in a subfolder (`fixtures/<area>/`, not loaded as routes) and may be imported without an extension.
- A string body with a non-JSON `content-type` header is sent as it is (`/img/:kind/:file` placeholder SVGs, which need no key).
- Person page (`fixtures/person.ts`, data in `fixtures/person/`): `17419` Bryan Cranston (living, upcoming work, 46 self credits, family and 87 awards, watched line), `129101` Lance Reddick (deceased, work after his death, one nomination, no family), `4242003` Mara Linden (a spouse with a person id, children and upcoming work: the family block at its usual count, 3 lines on desktop and 2 below lg), `17485` Oliver Platt (a guest face of The Bear's S01E02, linked from the episode modal without a slug). `4243000` to `4243999` are Lance Reddick under that id ("Cold Person <id>", slug `cold-person-<id>`): a person nothing has cached, for a first visit (`coldPersonId()` in `e2e/helpers/session.ts`; slow its reads with `slowSharedRead`). Any other id is a 404.
- A `handle` that returns `undefined` passes the request to the next matching route (file order; e.g. `/series/:id` for ids another fixture owns). Fixtures for invented people answer only for their own viewers and ids, so several streams can serve `/me` side by side.
- One owner per route and viewer: a fixture that sorts first and answers for the same viewer shadows the state of the one after it. Every signed-in viewer here is also a profile person, so the show store (`show.ts`) alone answers `/me/library-ids` (over the person's profile Library) and `PATCH /me/series/:id/prefs`; the profile fixtures only follow those writes and pass on. `test/stubRouteOwners.test.ts` runs requests through the server's own first-answer loop (`dispatch.ts`).

## Profile sub-pages (Library, History, Circle)

`fixtures/__profile-pages.ts` (data in `fixtures/user-profile/pages-*.ts`) implements the API's profile pages contract with the API's own paging logic (`queryShelf` from `@tvseri.es/utils`), so stub and API can't drift.

| Route | Stub |
| --- | --- |
| `GET /user/:id/library`, `/user/:id/library/:shelf` | every profile person, every shelf for any signed-in viewer; 401 signed out, 400 for a bad query (the shared Valibot schema) |
| `GET /me/circle/people` | alex: 8 follows (leo and rumi only on the Circle routes, see `social.ts`) (juno super, tamsin very high, oskar high, bea medium, leo low, rumi very low and nothing in progress, ivo and wren no level; oskar's latest show is stopped), juno, wren, noor and sam as followers, the last two to follow back; the heavy profile: 100 rows, `capped` |
| `?include=watching` on `/user/:id/followers|following` | `watching` per row; 400 above `limit=24` |
| `GET /user/:id/watched` | `start_date` + `end_date` (both, inclusive), `sort_direction`, offset cursor; every item's `source` (`fixtures/user-profile/sources.ts`); `from=<WatchSource>` keeps one source, and a filtered range's first page adds `newer`/`older` |
| `GET /user/:id/watched/sources` | Came from's counts per source, `unknown` = dated items nothing names + undated |
| `GET /user/:id/stats/years`, `/stats/:year/daily` | from each person's history: `months` (regular episodes), `undated` (alex 23, heavy 600, seenit 18) |

People: alex (60 shows, 2 stopped: The Chosen this year, Midsomer Murders in 2025), juno (alex visiting: new-to-alex favourites `bulk40`–`bulk44`, shared finished, shows on alex's watchlist only, both favourited), `marathonwatcher-2026` (320 shows: 48 watching + 12 stopped, 48 watchlist over three years, 210 finished, 98 favourites; titles with The/A/An, accents, digits, Japanese, Korean, Arabic, 80+ characters; a diary of 6,000 dated episodes January 2024 to August 2026 with specials, a 36-episode bulk day on 14 Jun 2025, an 8-episode binge on 6 Dec 2025, a four-show day on 2 Aug 2026, nothing in February 2025 and 300 episodes in March 2024), `seenit` (two finished shows, undated only: Stats opens on an empty year), nina (day 0), kit (0 follows either way: Circle shows its empty states).

Writes: `POST /user/:id/list/:list`, `DELETE /user/:id/list/:list/:itemId` and `PATCH /me/series/:id/prefs` `{ paused }` update the test's Library (Undo's `createdAt` keeps the order; a stop stamps `stoppedAt`, Keep or `null` ends it), then pass on to the fixture that answered before. Outage profiles: `out-<mode>-<read>` (`fixtures/user-profile/outage.ts`); a read of the viewer's own (`/me/...`) fails through `POST /__stub/outage` `{ includes, mode }`.

Notifications (`fixtures/settings-notifications.ts`): `GET /me/notifications`, `PUT /me/notifications/:kind`, `PUT /me/devices`, `POST /me/devices/remove`. alex has something ahead on every row, mira two stopped services and nothing dated, everyone else nothing; choices and phones live as long as the process.

Passkeys (`fixtures/settings-passkeys.ts`, store in `fixtures/settings/passkeys.ts`): `GET`/`POST /me/passkeys`, `POST /me/passkeys/options`, `PATCH`/`DELETE /me/passkeys/:id`, by the API's rules (ten at most, a challenge used once, a credential on one account only). alex has two (Mac, never used; iPhone, used Nov 11); everyone else none; nina, made on the stub's today, gets `offer`. The relying party is `localhost` and the challenge is the same per viewer every time (the app's contract files stay put); an add needs only a `webauthn.create` `clientDataJSON` for the open challenge, no signature check (the API does that).

Not this show (`fixtures/settings.ts`): `GET`/`POST`/`DELETE /me/connections/:service/not-this-show`, kept per test; `POST` remembers the show's own title (the API's fallback) and answers 404 for an unknown show. alex's The Bear S02E06 is a Netflix sync mark (`fixtures/show/store.ts`), so its unmark toast offers Not this show.
