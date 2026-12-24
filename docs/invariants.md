# Invariants

The ids that test titles cite, as `(home-13)` or `import-10:`: one rule each, stated by the test that cites it most narrowly; Where lists every test file that checks it. Ids only ever checked together share a row. An open bug’s test pins today’s wrong answer and says so in its comment. Families: async (the nightly validation cron), auth (sessions and the proxy), cache (cache lifetimes), calendar (the calendar’s days and months), counters, facts (series facts read from TMDB), history (the diary), home, import (CSV import, the matcher and the service sync), library (the Library’s shelves and paging), lists, marking, metrics (the dashboard’s numbers), nightly (the crons), overview (the profile overview’s blocks), summaries. A new invariant takes the next free number of its family and a row here.

| Id | Rule | Where |
| --- | --- | --- |
| async-10 | nightly cron: fails the invocation when it cannot queue the users, so Lambda counts an error | `apps/api/test/validateWatchedStatus.test.ts` |
| auth-1 | round-trips every token payload | `apps/web/src/auth/crypto.property.test.ts` |
| auth-2 | returns null, never throws, for any string that is not one of its cookies | `apps/web/src/auth/crypto.property.test.ts` |
| auth-3 | throws without SECRET_KEY instead of reading the cookie as invalid | `apps/web/src/auth/crypto.property.test.ts` |
| auth-4 | is none without a cookie | `apps/web/src/auth/session.property.test.ts` |
| auth-5 | is invalid for a cookie it cannot read, in any mode, and never refreshes it | `apps/web/src/auth/refresh.property.test.ts`, `apps/web/src/auth/session.property.test.ts`, `packages/utils/src/authServerFetch.property.test.ts` |
| auth-6 | The cookie the proxy writes holds exactly the new tokens | `apps/web/src/auth/session.property.test.ts`, `apps/web/src/proxy.property.test.ts` |
| auth-8 | web session timings against the issuer’s token lifetimes: remembers a refresh verdict for less than the issuer’s reuse window | `apps/web/src/auth/issuerTtl.test.ts` |
| auth-9 | other `resolveSession` call is read-only. | `apps/web/src/auth/onlyProxyRefreshes.test.ts`, `apps/web/src/proxy.property.test.ts` |
| auth-10 | runs before every route that imports a session reader, or sits below a helper that does | `apps/web/src/proxyMatcher.property.test.ts` |
| auth-11 | runs on every protected API path without cookies, so it can answer 401 | `apps/web/src/auth/proxyDecision.property.test.ts`, `apps/web/src/proxyMatcher.property.test.ts` |
| auth-12 | writes the cookie names in the matcher exactly as the constants | `apps/web/src/proxyMatcher.property.test.ts` |
| auth-13 | pages: runs on every navigation that carries a session or display cookie | `apps/web/src/proxyMatcher.property.test.ts` |
| auth-14 | a user API without a usable session never runs: 401 | `apps/web/src/auth/proxyDecision.property.test.ts`, `apps/web/src/proxy.property.test.ts` |
| auth-15 | it is only ever written with a name, from /me or kept; | `apps/web/src/auth/proxyDecision.property.test.ts`, `apps/web/src/proxy.property.test.ts` |
| auth-16 | readCookieUser: reads back any username Next wrote, wherever the cookie sits | `apps/web/src/auth/displayUsername.property.test.ts` |
| auth-17 | the display cookie goes whenever the session does | `apps/web/src/app/api/auth/signInRoutes.property.test.ts`, `apps/web/src/auth/sessionCookies.property.test.ts`, `apps/web/src/proxy.property.test.ts` |
| auth-18 | touches no cookie and reads no session on a local server without the secret | `apps/web/src/app/api/auth/signInRoutes.property.test.ts`, `apps/web/src/auth/localWithoutSecret.property.test.ts`, `apps/web/src/proxy.property.test.ts` |
| auth-19 | session readers outside the proxy: auth() has a user only for a usable, verified session that /me knows, and writes no cookie | `apps/web/src/auth/sessionReaders.property.test.ts` |
| auth-21 | toTokenPayload: dates the cookie from the issuer’s expiresIn, never a constant | `apps/web/src/auth/refresh.property.test.ts`, `apps/web/src/auth/session.property.test.ts` |
| auth-22 | toSafeReturnTo: always returns a same-origin path that is never protocol-relative | `apps/web/src/auth/returnTo.property.test.ts` |
| auth-23 | sends the website back to the callback path the web app serves | `apps/auth/src/lib/allowClient.property.test.ts`, `apps/web/src/app/api/auth/signInRoutes.property.test.ts`, `apps/web/src/auth/login.property.test.ts` |
| auth-24 | isFirstSignIn: is no without a start time or a readable createdAt | `apps/web/src/auth/firstSignIn.property.test.ts` |
| auth-25 | isAccountGone: is true only for an ApiError with status 401 and the AccountGone code | `apps/web/src/auth/me.property.test.ts` |
| auth-26 | createAllowClient: allows exactly a known client’s exact redirect URI, with S256 PKCE and the code flow | `apps/auth/src/lib/allowClient.property.test.ts` |
| auth-27 | issuer origin: names itself from its configured origin, whatever forwarded headers say | `apps/auth/src/app.property.test.ts`, `apps/auth/src/lib/sendLimits.property.test.ts` |
| auth-28 | sendSourceFor: maps every spelling of an IPv6 address to its /64, written out | `apps/auth/src/lib/sendLimits.property.test.ts` |
| auth-29 | createRefreshProperties: only ever changes the role, and only for a found user whose role changed; it never throws | `apps/auth/src/lib/refresh.property.test.ts` |
| auth-31, auth-33 | code send caps: posts that send nothing never take a slot of the network’s hourly cap | `apps/auth/src/app.property.test.ts` |
| auth-34 | createUser: generates the public handle from chance alone, never from the email or the name | `apps/auth/src/lib/db/user.property.test.ts` |
| auth-35 | A hung SES call must not wait out the Lambda's own timeout | `apps/auth/src/lib/emailTimeout.test.ts`, `apps/web/src/auth/sessionCookies.property.test.ts`, `packages/utils/src/authServerFetch.property.test.ts` |
| auth-36 | the auth pages’ site links: point at the local Next server under sst dev, otherwise at www on the stage’s domain | `apps/auth/src/lib/clients.property.test.ts` |
| cache-1 | one lifetime per profile: a `use cache` profile keeps what its Cache-Control header says: fresh for s-maxage, then stale-while-revalidate, browsers max-age | `apps/web/src/lib/cache/cacheLifeProfiles.property.test.ts` |
| calendar-1 | the calendar’s days: hold every episode dated in the window once, on its air day, in one ticket per show, season and day, in any order of the shows | `apps/api/src/lib/calendar/build.property.test.ts` |
| calendar-2 | the calendar’s months: Previous and Next land in the month that many on, on the same day or that month’s last; a month’s grid is six weeks from a Monday holding every day of it | `apps/web/src/app/(site)/u/[username]/(profile)/calendar/_lib/calendarDates.property.test.ts` |
| calendar-3 | the coming season of a running show (No date yet, Next season) is never one that has already started, whatever TMDB counts as aired | `apps/api/src/lib/nextSeason.property.test.ts` |
| counters-1 | a batch moves the sources by what it moves the count | `apps/api/test/watchedCounters.property.test.ts` |
| counters-2, counters-3 | specials never move a counter, a MODIFY never moves the count or runtime (even one that changes it), and the sources move by where the record came from | `apps/api/test/watchedCounters.property.test.ts` |
| counters-4 | and so does the heal's read of the partition | `apps/api/test/watchedCounters.property.test.ts` |
| counters-5, counters-7 | the seed reads, the heal read and the source counts agree on one population | `apps/api/test/profileCounters.property.test.ts` |
| counters-6 | Watched sort keys: every episode sort key parses back to its series, season and episode | `apps/api/src/lib/db/watched/keys.property.test.ts` |
| counters-8 | WATCH_SOURCES: has no duplicates and holds no `none` (the counters add it as a bucket) | `packages/schemas/src/watch-source.property.test.ts` |
| counters-9 | nothing applied, so the retry applies it once | `apps/api/test/watchedCounters.property.test.ts` |
| counters-10, counters-11 | deltas, however many land at once, add up exactly (no clamping) and never create a counter | `apps/api/test/profileCounters.property.test.ts` |
| counters-12 | the heal replaces only a counter still as read, leaves missing ones, and a second run writes nothing | `apps/api/test/profileCounters.property.test.ts` |
| counters-13 | the read path never answers a negative or partial value | `apps/api/test/profileCounters.property.test.ts` |
| counters-14 | writes nothing back for a user who is gone or being deleted | `apps/api/test/watchedCounters.property.test.ts` |
| counters-15 | every counter key a user gets is in profileCounterCacheKeys (what delete account clears) | `apps/api/test/profileCounters.property.test.ts` |
| facts-1 | a show’s total length is the sum of its regular episodes’ own runtimes, however they vary, specials left out | `apps/api/test/seriesFactsRuntime.property.test.ts` |
| history-1 | Properties of the History diary (invariants history-1 to -9 and -11 to | `apps/web/src/lib/profile/diary.property.test.ts` |
| history-2 | one zone per view: a jump’s items group into months up to the jumped one; a month’s read into exactly it | `apps/web/src/app/api/u/[username]/watched/route.property.test.ts`, `apps/web/src/lib/profile/diary.property.test.ts`, `apps/web/src/lib/profile/history.property.test.ts` |
| history-3 | a jump reads from the API’s lowest watchedAt: starts at MIN_WATCHED_AT, so the API never looks for `older` on a jump | `apps/web/src/lib/profile/diary.property.test.ts` |
| history-4 | ?month= parses to itself or nothing: takes every month from January 2000 on, and none before it | `apps/web/src/lib/profile/diary.property.test.ts` |
| history-5 | the diary dedupes: the same items twice, or overlapping pages, give the months of once | `apps/web/src/lib/profile/diary.property.test.ts` |
| history-6 | keys are unique: rows in the diary, episodes in a row, days in a month, months in the list | `apps/web/src/lib/profile/diary.property.test.ts` |
| history-7 | order is canonical: months, days, rows and episodes in their order | `apps/web/src/lib/profile/diary.property.test.ts` |
| history-8 | a row’s aggregates match its episodes: runtime, season, title, bulk and range | `apps/web/src/lib/profile/diary.property.test.ts` |
| history-9 | head and line tags are exclusive: a head tag for one source from elsewhere, line tags for a mixed run, nothing otherwise | `apps/web/src/lib/profile/diary.property.test.ts` |
| history-10 | the owner's open import on every later page, null for anyone else | `apps/web/src/app/api/u/[username]/watched/route.property.test.ts`, `apps/web/src/lib/profile/history.property.test.ts`, `apps/web/src/lib/profile/views.property.test.ts` |
| history-11, history-12 | createDiary is buildDiary, and keeps what did not change: any sequence of pages, zones and years gives the from-scratch diary | `apps/web/src/lib/profile/diary.property.test.ts` |
| history-13 | the month line matches the month index: the index’s count when it has one, else what is loaded | `apps/web/src/lib/profile/diary.property.test.ts`, `apps/web/src/lib/profile/history.property.test.ts` |
| history-14 | the month index: keeps years and months with episodes, newest month first, years in input order | `apps/web/src/lib/profile/diary.property.test.ts` |
| history-15 | History invariant history-15 at Jump to (past bug 688302163): from the | `apps/web/src/app/(site)/u/[username]/(profile)/history/_components/JumpTo.property.test.tsx`, `apps/web/src/lib/profile/diary.property.test.ts` |
| history-16 | Newer: names the smallest newer month in the index, else null | `apps/web/src/lib/profile/diary.property.test.ts`, `apps/web/src/lib/profile/history.property.test.ts` |
| history-17 | This week from the page matches the daily counts: whenever the page can tell, it tells the same | `apps/web/src/lib/profile/diary.property.test.ts` |
| history-18 | the week is Monday to Sunday in the owner’s zone: counts a day exactly when it is in the local Monday–Sunday | `apps/web/src/lib/profile/diary.property.test.ts` |
| history-19 | which would hide a rejection nobody else handles | `apps/web/src/lib/profile/history.property.test.ts` |
| history-20 | a read that is started gets used: loadHistoryStart reads the newest page only for the first page (no month, no source) or the owner’s This week | `apps/web/src/lib/profile/history.property.test.ts` |
| history-21 | the filter keeps a record exactly when watchSourceOf names the source | `apps/api/test/historySources.property.test.ts` |
| history-22 | watchSourceOf: is total and deterministic, and answers a source from WATCH_SOURCES or undefined | `packages/schemas/src/watch-source.property.test.ts` |
| history-23 | a member’s view gives the owner’s source: for every record a validated write can store | `apps/api/test/historySources.property.test.ts` |
| history-24 | members never see import ids: any member read holds only the member fields and a source | `apps/api/test/historySources.property.test.ts` |
| history-25 | filtered pages: follow the cursor to exactly the unfiltered read’s items from the source, once each, in order | `apps/api/test/historySources.property.test.ts` |
| history-26 | and `older` | `apps/api/test/historySources.property.test.ts`, `apps/web/src/lib/profile/history.property.test.ts`, `apps/web/src/lib/profile/pages.property.test.ts` |
| history-27 | a filtered page holds a watch unless the source is done: reads on through empty pages until a watch, the end, or 20 reads | `apps/web/src/lib/profile/pages.property.test.ts` |
| history-28 | Came from’s counts add up: is null exactly when fewer than two sources have episodes; a source counted below zero has none | `apps/web/src/lib/profile/cameFrom.property.test.ts` |
| history-29 | the stream keeps every source counter at the stored items’ count | `apps/api/test/historySourceCounts.property.test.ts` |
| history-30 | a malformed month, within or source is a 400: refuses before reading anything | `apps/api/test/historySources.property.test.ts`, `apps/web/src/app/api/u/[username]/watched/route.property.test.ts`, `apps/web/src/lib/profile/cameFrom.property.test.ts`, `packages/schemas/src/watch-source.property.test.ts` |
| history-31 | the filtered diary and its total: counterexample: the total counts an undated regular episode, the rows a dated special | `apps/api/test/historySources.property.test.ts`, `apps/web/src/lib/profile/history.property.test.ts` |
| history-32 | every History query parameter is bounded: a request with any value out of bounds is a 400; within bounds, at most min(limit, 100) items | `apps/api/test/historySources.property.test.ts` |
| history-33 | a cursor goes on under its own range and source: reads the jump’s range in the owner’s zone with the same source and cursor; `within` wins over `month` | `apps/web/src/app/api/u/[username]/watched/route.property.test.ts` |
| history-34 | History invariant history-34: new server data (a new ?from=/?month=, a | `apps/web/src/lib/pagination/usePaginated.property.test.ts` |
| home-1 | no row draws a show a row above it draws or starts from, but the viewer’s own state and Premieres | `apps/web/src/lib/home/rows.property.test.ts` |
| home-2 | draws an order-kept part of its own list, never more than its limit | `apps/web/src/lib/home/claims.property.test.ts`, `apps/web/src/lib/home/rows.property.test.ts` |
| home-3 | draws nothing or at least its minimum; under it, hands the same claims on | `apps/web/src/lib/home/claims.property.test.ts` |
| home-4 | a row that draws claims exactly what came in, its anchors and what it drew | `apps/web/src/lib/home/claims.property.test.ts` |
| home-5 | within a row, drops only a candidate whose every show it already drew | `apps/web/src/lib/home/claims.property.test.ts` |
| home-6 | leaves out before counting and fills to its limit from further down (home-6, the count rule of home-18) | `apps/web/src/lib/home/claims.property.test.ts`, `apps/web/src/lib/home/rows.property.test.ts` |
| home-7 | claimChain (properties, home-7): settles each row from its own read and the rows above, in any order the reads answer; a failed row claims nothing and fails nothing below | `apps/web/src/lib/home/claims.property.test.ts` |
| home-8a | a personal row draws the first of its own list that no shared row and no personal row above it draws | `apps/web/src/lib/home/rows.property.test.ts` |
| home-9 | Continue watching (properties, home-9): claims exactly the shows it draws, the first eight of Up next, and counts every one | `apps/web/src/app/(site)/_home/data/personal.property.test.ts` |
| home-10 | signed in with nothing personal, every shared row is the signed-out row | `apps/web/src/lib/home/rows.property.test.ts` |
| home-11 | the spotlight is trending’s first ten with a backdrop, the same on the planned page | `apps/web/src/lib/home/loaders.property.test.ts`, `apps/web/src/lib/home/rows.property.test.ts` |
| home-12 | leaves out per row what the viewer’s library rules out, and nothing else | `apps/web/src/lib/home/rows.property.test.ts` |
| home-13 | every shared row draws within the plan’s wait, whichever viewer reads never answer | `apps/web/src/app/(site)/_home/data/viewer.property.test.ts` |
| home-14 | within (properties, home-14): never rejects: the read when it answers in time, else the fallback | `apps/web/src/app/(site)/_home/data/within.property.test.ts` |
| home-15 | thisWeekOf (properties, home-15): draws the soonest eight of a week of three series or more: day by day from today, each day in the read’s order, one show on two days as two | `apps/web/src/app/(site)/_home/data/thisWeek.property.test.ts` |
| home-16 | The API's picks: a source and shows like it, never the source itself */ | `apps/api/test/homePicks.property.test.ts`, `apps/web/src/lib/home/rows.property.test.ts` |
| home-17 | a personal row with nothing of its own is null at once, never waiting for the rows above | `apps/web/src/lib/home/rows.property.test.ts` |
| home-18 | sends the web row enough shows to keep its count when TMDB has them | `apps/api/test/homePicks.property.test.ts`, `apps/web/src/lib/home/claims.property.test.ts` |
| home-22 | is date-pure: the same library on the same day picks the same source and shows | `apps/api/test/homePicks.property.test.ts` |
| home-23 | withGenreNames (properties, home-23): every genre left is named, in the order it came, from the ids it had | `apps/api/src/lib/home/pickItems.property.test.ts`, `apps/api/test/homePicks.property.test.ts` |
| home-24 | asks every day read with the page’s day, and the day builds with their version | `apps/web/src/lib/home/loaders.property.test.ts` |
| home-25 | candidates built while TMDB’s genre list failed are kept no longer than a day, not the week | `apps/api/test/homePicks.property.test.ts`, `apps/web/src/lib/home/loaders.property.test.ts` |
| home-26 | a failing Cache table is a miss: the same answer, never a 500 | `apps/api/test/homePicks.property.test.ts` |
| home-27 | a page reusing the day entry as late as it can still names the new day by 00:15 | `apps/web/src/lib/home/loaders.property.test.ts`, `apps/web/src/lib/cache/untilUtcMidnight.property.test.ts` |
| home-28 | readAsViewer (properties, home-28): reads from the token beside GET /me: null signed out, the read signed in, a failure when a verified session has no profile | `apps/web/src/app/(site)/_home/data/personal.property.test.ts` |
| home-30 | a season counts by its real episode numbers: a count of its episodes is its first ones, in order | `apps/api/src/lib/home/episodeNumbers.property.test.ts` |
| home-31 | draws every premiere with a poster, counted from the page’s day, none aired; the lead first while it has a backdrop, the rest by day | `apps/web/src/lib/home/loaders.property.test.ts` |
| home-32 | getSetup (properties, home-32): draws Finish setting up unless the API hides it, its bars the parts as they came; an answer of the wrong shape draws nothing | `apps/web/src/app/(site)/_home/data/personal.property.test.ts` |
| home-33 | New this week is short only when the week is: art counts before the cut, and no series left out is more popular | `apps/api/src/lib/home/weekRelease.property.test.ts` |
| home-34 | New this week has the same series, those on a streaming service first, each part in the order it came | `apps/api/src/lib/home/weekRelease.property.test.ts` |
| home-35 | how much is out counts within the season that premiered, wherever TMDB numbers it from, never the series | `apps/api/src/lib/home/weekRelease.property.test.ts` |
| home-36 | Premieres is short only when the window is: a poster and enough attention count before the cut, no series left out is better known, and the kept go by day | `apps/api/src/lib/home/premiereChoice.property.test.ts` |
| home-37 | Premieres has one lead at most: the nearest well-known series of the row with a backdrop, none when there is none | `apps/api/src/lib/home/premiereChoice.property.test.ts` |
| home-38 | Premieres is the same for every visitor: its own list, whatever the rows above draw and whoever is looking | `apps/web/src/lib/home/rows.property.test.ts` |
| home-39 | A premiere never loses its place to more votes or more popularity, and a well-known one never to one that is neither | `apps/api/src/lib/home/premiereChoice.property.test.ts` |
| import-1 | only certain evidence is written: a show whose episode titles are only similar to the cell never matches | `packages/import/src/matcher.property.test.ts` |
| import-2 | a bare number without a readable season: never matches on a show with two or more regular seasons | `packages/import/src/matcher.property.test.ts` |
| import-3 | ambiguity is never a match: the same exact title in two seasons, season unknown, is a problem | `packages/import/src/matcher.property.test.ts` |
| import-4 | an exact title agrees on its letters: compareTitles is exact only for titles with the same letters | `packages/import/src/matcher.property.test.ts` |
| import-5 | titleKey is the matcher’s exact title: two titles share a key exactly when the matcher calls them the same | `packages/import/src/matcher.property.test.ts` |
| import-6 | normalizeTitle is idempotent: normalising twice is normalising once | `packages/import/src/matcher.property.test.ts` |
| import-7 | numbers round-trip: a season number, its text and "Season n" all read as n (0 included) | `packages/import/src/parseEntry.property.test.ts` |
| import-8 | no nameless episode rows: a Netflix episode row names its show and episode, trimmed | `packages/import/src/rows.property.test.ts` |
| import-9 | a cut text is never read as a number: "Episode 1..." or "1..." never matches episode 1 by its number | `packages/import/src/matcher.property.test.ts`, `packages/import/src/parseEntry.property.test.ts` |
| import-10 | a later part of a split season is never read by number: its cell is text no episode number is read from | `packages/import/src/primeRow.property.test.ts` |
| import-11 | Prime titles and seasons: primeTitle is idempotent and leaves no version label, a country tag the matcher’s way | `packages/import/src/primeRow.property.test.ts` |
| import-12 | an import item stays inside the API schema: toImportItem: unknown date exactly when there is none, runtime in a day, no empty still | `packages/import/src/importItem.property.test.ts` |
| import-13 | planBatch partitions a batch: each episode once, the first wins; "already written" only for its own id on the same date | `apps/api/test/imports.property.test.ts` |
| import-14 | every watched write follows the claim in the same request | `apps/api/test/imports.property.test.ts` |
| import-15 | the import counts exactly what its answered batches reported | `apps/api/test/imports.property.test.ts`, `apps/web/src/app/(site)/settings/import/_lib/lastImport.property.test.ts` |
| import-16 | nothing keeps the id | `apps/api/test/imports.property.test.ts` |
| import-17 | claim, count and Undo guard: writes only after the claim, counts only what landed, and no import starts while an Undo runs | `apps/api/test/imports.property.test.ts` |
| import-18, import-20 | skips the import cleared are back, unless re-marked by hand | `apps/api/test/imports.property.test.ts` |
| import-19 | the skips are back before the first delete | `apps/api/test/imports.property.test.ts` |
| import-21 | a batch sent again after a failure counts as one send: written and skipped equal a single successful send | `apps/api/test/imports.property.test.ts` |
| import-22 | prepareRows conserves rows: every row is a film, too long, a repeat, a row or a date problem | `apps/web/src/app/(site)/settings/import/_lib/prepareRows.property.test.ts` |
| import-23 | one row per episode, with the latest date: keeps the latest valid date of each repeat, undated only when none is dated | `apps/web/src/app/(site)/settings/import/_lib/prepareRows.property.test.ts` |
| import-24 | a row is a film for four reasons only: films are rows without a show or an episode, of Type Movie, or trailers | `apps/web/src/app/(site)/settings/import/_lib/prepareRows.property.test.ts` |
| import-25 | every prepared row passes the route’s row schema: flags exactly the episode rows with a cell over the limit, and keeps a service up to its limit | `apps/web/src/app/(site)/settings/import/_lib/prepareRows.property.test.ts` |
| import-26 | an accepted date is in range, at local noon: formats then parses back to the day, refused exactly for the right reason | `apps/web/src/app/(site)/settings/import/_lib/parseDate.property.test.ts` |
| import-27 | the date order is consistent: a part above 12, or equal parts, is never assumed and reads the same under unknown | `apps/web/src/app/(site)/settings/import/_lib/parseDate.property.test.ts` |
| import-28 | our own history export imports back unchanged: file → columns → rows gives the history back | `apps/web/src/app/(site)/settings/import/_lib/readCsv.property.test.ts` |
| import-29 | planChunks is a deterministic, size-bounded permutation: every row once, no chunk over size, the same chunks every time, a small show in one chunk | `apps/web/src/app/(site)/settings/import/_lib/runChunks.property.test.ts` |
| import-30 | the resume point never moves back past finished work: resumeChunk never decreases, answered rows never pass the total, a finished import answered each row once | `apps/web/src/app/(site)/settings/import/_lib/runChunks.property.test.ts` |
| import-31 | Continue always recovers: importCreated lands only from starting, or running without an id; a failed start continues into running | `apps/web/src/app/(site)/settings/import/_lib/importState.property.test.ts` |
| import-32 | the tally adds up: shows stay unique with their counts summed; the rate stays within 0 and 1 | `apps/web/src/app/(site)/settings/import/_lib/importState.property.test.ts` |
| import-33 | fixes count only once sent: a pick adds what the route answered for it, and nothing before | `apps/web/src/app/(site)/settings/import/_lib/importState.property.test.ts` |
| import-34 | no fix write lands on a dead import: after Undo or leaving no pick is sent; a toast’s Undo only drops its own pick while it waits | `apps/web/src/app/(site)/settings/import/_lib/useImporter.test.tsx` |
| import-36 | one number for the episodes an import brought in: the nav’s count of the last import is the result card’s for the same writes | `apps/web/src/app/(site)/settings/import/_lib/lastImport.property.test.ts` |
| import-38 | undoable means really undoable: undoableImport offers an import that wrote episodes and whose Undo never started | `apps/web/src/app/(site)/settings/import/_lib/lastImport.property.test.ts` |
| import-39 | MATCHER_VERSION pins the matching rules: is the version this table was written for | `packages/import/src/matcherVersion.test.ts` |
| import-40 | the episodes offered are capped: a season with no fitting title offers its episodes, at most 60 | `packages/import/src/matcher.property.test.ts` |
| import-41 | a sync run again over the same history: writes nothing new; Watched and the review list stay exactly as the first chain left them | `apps/api/test/connectionSync.property.test.ts` |
| import-42 | a hand-marked entry is written but never moves where the next sync starts: syncedThrough is the newest real watch read | `apps/api/test/connectionSync.property.test.ts` |
| import-43 | Disney+’s sweep keeps every dated catalogue title once, newest first, whatever names they share | `apps/api/src/lib/disney/reader.property.test.ts` |
| import-44 | a history swept again in each step: a play that stayed is handed out once, none twice, newest first, whatever was added or removed between steps | `apps/api/src/lib/connections/sweptPages.property.test.ts` |
| import-45 | Paramount+: a play named once keeps its name on every later sync, whatever the show’s list read again leaves out | `apps/api/src/lib/paramount/reader.property.test.ts` |
| import-46 | Netflix: a sync reads a history only on the profile on screen (`userGuid`), the linked one, never the account’s or another guid on the page | `apps/api/src/lib/netflix/viewingActivity.property.test.ts` |
| library-1 | seek pagination over any shelf and sort: either cursor reads every show on the shelf once, in the order of one unpaged read; a show added or removed between reads never repeats or skips one that stayed | `packages/utils/src/library/shelf.property.test.ts` |
| library-2 | shelf counts: a shelf’s count is the total its owner pages through | `packages/utils/src/library/shelf.property.test.ts` |
| library-3 | the Library’s shelves from the stored prefs: a show in progress is on exactly one of Watching or Stopped by isStopped, and snoozed (isSnoozed at the read) only on Watching | `apps/api/test/libraryShelves.property.test.ts` |
| lists-1 | Waiting for: adds a Finished show resuming soon only while it is still Finished as read | `apps/api/src/lib/listSync/writes.property.test.ts`, `apps/api/test/listSyncTmdb.property.test.ts` |
| lists-2 | listWrites: puts the show's own list fields, the same on every run | `apps/api/src/lib/listSync/writes.property.test.ts` |
| lists-3 | decideListState: is Finished exactly when a regular episode is watched and no aired one is open; rows outside the aired episodes never close one | `apps/api/src/lib/listSync/state.property.test.ts`, `packages/utils/src/series/airedAt.property.test.ts` |
| lists-4 | listPlaceOf: is the newest dated regular watch (the one lastWatchOf names); with only undated ones, the newest of those; null with none | `apps/api/src/lib/listSync/writes.property.test.ts`, `apps/api/test/listSyncTmdb.property.test.ts` |
| lists-6 | a mark's stream sync re-puts the show between the job's read and its write | `apps/api/src/lib/listSync/budget.property.test.ts`, `apps/api/test/listSync.property.test.ts` |
| lists-7 | the nightly reconcile: heals what the stream missed, never undoes a hand removal, claims the cap only for a real change, and never overwrites a mark made meanwhile | `apps/api/test/listSync.property.test.ts`, `apps/api/test/listSyncTmdb.property.test.ts` |
| lists-8, lists-9 | resyncShow: writes the summary and places the show independently (one failing never skips the other), and never takes a watched show TMDB lists nothing aired for out of its lists | `apps/api/test/listSync.property.test.ts` |
| lists-10 | the watchlist entry is parked while the show is watched, and put back at its place only once nothing regular is | `apps/api/src/lib/listSync/writes.property.test.ts`, `apps/api/test/listSync.property.test.ts` |
| lists-11 | the stream places a show while TMDB is down: places it from its stored facts by the same aired rule | `apps/api/test/listSyncTmdb.property.test.ts` |
| lists-12 | the seasons every total counts: every season whose air date has passed, and none still to start once one has, whatever TMDB names as last aired | `packages/utils/src/series/airedAt.property.test.ts` |
| marking-1 | episode codes: round-trip: parse(code(ref)) is ref | `packages/schemas/src/episode-code.property.test.ts` |
| marking-2 | the Watched key formats: an episode sort key parses back to its show, season and episode | `apps/api/src/lib/db/watched/watched.property.test.ts` |
| marking-3 | applyOp: mark, unmark, skip and unskip do what they say and nothing else | `apps/web/src/lib/marking/state.property.test.ts` |
| marking-4 | restoreOps: puts the codes back exactly as they were and leaves every other code as it is | `apps/web/src/lib/marking/state.property.test.ts` |
| marking-5 | applyPending: is the ops folded in order, with a started show drawn off the watchlist | `apps/web/src/lib/marking/state.property.test.ts`, `apps/web/src/lib/marking/store.property.test.ts` |
| marking-6 | sequence: stops at the first failure and passes on everything saved, with the latest server time | `apps/web/src/lib/marking/chain.property.test.ts`, `apps/web/src/lib/marking/store.property.test.ts` |
| marking-8 | a scope unmark after a write that failed meanwhile: takes the scope as the API had it, not as the view drew it at the press | `apps/web/src/lib/marking/chain.property.test.ts`, `apps/web/src/lib/marking/commands/index.property.test.ts`, `apps/web/src/lib/marking/commands/scope.property.test.ts` |
| marking-9 | createChains: runs one show's sends one at a time in enqueue order, whatever each one does | `apps/web/src/lib/marking/chain.property.test.ts` |
| marking-10 | settled: turns a throw, sync or async, into a failed result and an unknown action into outdated | `apps/web/src/lib/marking/chain.property.test.ts`, `apps/web/src/lib/marking/commands/index.property.test.ts`, `apps/web/src/lib/marking/commands/scope.property.test.ts` |
| marking-11 | what a mark writes leaves skips skipped: open episodes, a season’s open ones and Up to are exactly the aired episodes with no mark | `apps/api/test/scopeMark.property.test.ts`, `apps/web/src/lib/marking/commands/index.property.test.ts`, `apps/web/src/lib/marking/progress.property.test.ts` |
| marking-12 | a season past a thousand watched episodes: a scope mark keeps every earlier watch and a scope unmark removes them all | `apps/api/test/scopeMark.property.test.ts` |
| marking-13 | a whole-show mark past the cap: is refused before anything is read or written | `apps/api/test/scopeMark.property.test.ts` |
| marking-14 | batchWrite: retries unprocessed requests until all are applied, or throws: never drops one | `apps/api/src/lib/db/watched/watched.property.test.ts` |
| marking-15 | putWatchedItems: writes one item per episode, the first of each, and gsi2 keys only for a dated one | `apps/api/src/lib/db/watched/watched.property.test.ts` |
| marking-16 | the source each writer stores: a viewer mark: new is here, a new date keeps the record’s own | `apps/api/test/markSources.property.test.ts`, `apps/api/test/scopeMark.property.test.ts`, `apps/web/src/lib/marking/state.property.test.ts` |
| marking-17, marking-42 | History by source: a source's pages hold exactly the items watchSourceOf gives it, none twice, none skipped | `apps/api/src/lib/db/watched/watched.property.test.ts` |
| marking-18 | another member reads someone’s watches: sees the member fields and where each came from, never an import id | `apps/api/test/markSources.property.test.ts` |
| marking-19, marking-20 | Undo of an unmark: sends every record it holds as a valid mark request of restores only | `apps/web/src/lib/marking/restore.property.test.ts` |
| marking-21 | toBatchItems: turns any valid mark request into batch items the API takes | `apps/web/src/lib/marking/restore.property.test.ts` |
| marking-22 | hasEpisodeAired: is aired by the season’s count or from the start of its UTC air day | `apps/web/src/lib/marking/progress.property.test.ts`, `packages/utils/src/series/progress.property.test.ts` |
| marking-23 | a season’s episode numbers: run from its first number for its aired count | `apps/web/src/lib/marking/progress.property.test.ts`, `packages/utils/src/series/progress.property.test.ts` |
| marking-24 | the show page’s counts: left, to watch and per-season counts agree, and a record off the aired episodes never counts | `apps/web/src/lib/marking/progress.property.test.ts`, `packages/utils/src/series/progress.property.test.ts` |
| marking-25 | the eye of a season or the show: unmarks only a done scope it knows aired episodes for, keeps specials, and leaves an all-skipped one alone | `apps/api/test/scopeMark.property.test.ts`, `apps/web/src/lib/marking/commands/index.property.test.ts`, `apps/web/src/lib/marking/commands/scope.property.test.ts` |
| marking-26 | Mark next on a show the store has not seeded: places the show as its seeded view says, Finished when that mark was the last | `apps/web/src/lib/marking/commands/markNext.property.test.ts`, `apps/web/src/lib/marking/state.property.test.ts` |
| marking-27 | the watchlist and the library ids: refuses to add a started show to the watchlist | `apps/web/src/lib/marking/commands/lists.property.test.ts`, `apps/web/src/lib/marking/state.property.test.ts` |
| marking-28 | the library ids: apply a change made during the load on top of the loaded ids, in order, and drop it on a failed load | `apps/web/src/lib/marking/commands/lists.property.test.ts`, `apps/web/src/lib/marking/store.property.test.ts` |
| marking-29 | the marking store (marking-5, -6, -29): follows its model: views, versions, seeds, settles, failures and the saved count | `apps/web/src/lib/marking/store.property.test.ts` |
| marking-30 | the merge run: joins next-door marks of one show and season within 2 minutes, with one Undo to before the first | `apps/web/src/lib/marking/toasts.property.test.ts` |
| marking-31 | pressMark: one press per write: no multi-click, one per key, none at a pending press’s spot, re-armed when it settles | `apps/web/src/lib/marking/pressGate.property.test.ts` |
| marking-32 | the overview when a Watched read fails: fails the request instead of drawing the shows as unwatched | `apps/api/test/overviewWatchedRead.property.test.ts`, `apps/web/src/lib/marking/commands/refuseUnavailable.property.test.ts` |
| marking-33 | lastWatchOf: is one record’s episode and date: the newest dated regular watch, highest on a tie | `packages/utils/src/series/progress.property.test.ts` |
| marking-34 | useLiveUpNext: follows every mark through the store with the page’s clock, never its own | `apps/web/src/lib/marking/hooks.property.test.tsx` |
| marking-35 | the picker’s dates: Yesterday, Last weekend and a picked day are never after now | `apps/web/src/lib/marking/when.property.test.ts` |
| marking-36 | toPercentage: is 0 only for nothing, 100 only for everything, else at least 1 and rounded down | `apps/web/src/lib/marking/progress.property.test.ts` |
| marking-37 | the library hint: holds every show with history: finished, in progress or started at all | `apps/web/src/lib/marking/libraryHint.property.test.ts` |
| marking-38 | a bulk add: writes only the shows not on the list, so rollback and Undo put the list back exactly | `apps/web/src/lib/marking/bulk.property.test.ts` |
| marking-41 | getWatchedCount: counts regular episodes only, on every page | `apps/api/src/lib/db/watched/watched.property.test.ts` |
| marking-43 | hydration: draws every show as its first seed in render did, and tells subscribers only after the render | `apps/web/src/lib/marking/store.property.test.ts` |
| marking-45 | yourService: is the first of your services, in your order, that streams the show, never a channel, else none | `apps/web/src/lib/watchProviders/yourService.property.test.ts` |
| marking-46 | marking commands against the API (marking-8, -10, -11, -25, -46): ends every run, and the store holds exactly what the server saved | `apps/web/src/lib/marking/commands/index.property.test.ts` |
| marking-47 | a service's recent marks: `recent` reaches back past a quiet week for the latest five, `week` holds only the last 8 days, and the read stops at 2,000 marks | `apps/api/src/lib/db/watched/watched.property.test.ts` |
| marking-48 | firstEpisodeNumbers: starts every regular season at 1, or numbers them on without a gap or an overlap; reads the same in any order of the seasons, and specials never move a number | `packages/utils/src/series/episodeNumbers.property.test.ts` |
| marking-49 | Up to: leaves everything up to the target done and nothing after it in its season watched; the same target again changes nothing | `apps/web/src/lib/marking/progress.property.test.ts` |
| marking-50 | a show’s seed from a newer API: codes and sources this page doesn’t know drop only themselves, never the show’s other marks | `apps/web/src/lib/marking/schemas.property.test.ts` |
| marking-51 | the web’s prediction is the API’s rule: after any mark, unmark, skip or unskip, the control state and the Up next, Catching up and Almost done rows the tab draws are what the server answers for the same series, marks and prefs | `apps/web/src/lib/marking/prediction.property.test.ts`, `apps/web/src/app/(site)/u/[username]/(profile)/_components/overview/lanes.prediction.property.test.ts` |
| metrics-1 | web vitals: a metric reported again counts once, by its final value, whatever order the reports arrive in | `apps/api/src/lib/metrics/webVitalsAggregation.property.test.ts` |
| metrics-2 | an API route’s label is its plain pattern: every constraint gone, however its braces nest, and nothing else | `apps/api/src/middleware/metrics.property.test.ts` |
| metrics-3 | a metric’s route label is a page template or (other), never the path or anything in it; a page’s own path gets its template | `apps/web/src/lib/routeTemplate.property.test.ts` |
| nightly-1 | the nightly cron: queues exactly the users active within the window, never throws for refused sends, and throws when the index read fails | `apps/api/test/nightlyQueue.property.test.ts` |
| nightly-2 | queueWatchedStatusValidation: sends batches of at most 10 ids only, retries exactly the refused once, and counts what still failed | `apps/api/test/nightlyQueue.property.test.ts` |
| nightly-3 | recheckWatchedStatusIfInactive: queues a returning user at most once per window, only when both dates are older, and never throws | `apps/api/test/nightlyQueue.property.test.ts` |
| nightly-4 | eachRecordInTime: handles or reports every record; a record never starts without its reserve; one failure never fails the others | `apps/api/test/nightlyQueue.property.test.ts` |
| overview-1 | the overview’s watch-this-now blocks: a stopped, snoozed or waiting series is in none of Up next, Almost done, Catching up or Paused | `packages/utils/src/overview/blocks.property.test.ts` |
| overview-2 | the lanes’ placeholder, fitted to what a profile had here last: the same blocks in the same lanes and order, at the same heights, the owner’s and a visitor’s, on the web and in the app | `apps/web/src/app/(site)/u/[username]/(profile)/_components/overview/laneGhosts.property.test.tsx`, `apps/web/e2e/placeholders-profile.spec.ts`, `apps/ios/Core/Tests/CoreTests/ProfileLanesHintTests.swift`, `apps/ios/AppTests/LoadingParityTests.swift` |
| summaries-1 | a summary is the newest read's, whatever order the writes land in; an emptied show keeps a tombstone an older write loses to | `apps/api/test/rollups.property.test.ts` |
| summaries-2 | a later build from a changed read rewrites exactly the shows that changed, to what it read | `apps/api/test/rollups.property.test.ts` |
| summaries-3 | until the summaries are complete, a show without one is read from its items | `apps/api/test/rollups.property.test.ts` |
| summaries-4 | started shows come from any summary holding a regular episode, complete or not | `apps/api/test/rollups.property.test.ts` |
| summaries-5 | the years cache: stores a value read from asOf only when no clear at or after asOf came first | `apps/api/test/rollups.property.test.ts` |
