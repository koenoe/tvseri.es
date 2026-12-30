# List placement

Which of Finished (`WATCHED`), Up to date (`UP_TO_DATE`), In progress (`IN_PROGRESS`), Resuming soon (`RESUMING_SOON`) and the watchlist a show is in for a user. Derived from their watched items, their skips, TMDB’s aired episodes and whether the series is over (`isOver`). Users add only to favourites and the watchlist themselves (`routes/user/index.ts`). The one hand change to the other lists is removing a show from In progress.

## The rule

One rule, used by every writer: `decideListState` (`state.ts`), then `listWrites` (`writes.ts`).

- **Caught up**: at least one regular episode watched, and no aired regular episode open (neither watched nor skipped). The rule is `showProgress` in `@tvseri.es/utils`, shared with the web: a watched row or a skip outside the aired episodes (one yet to air, a made-up code) never closes an open one, so it never finishes a show. A caught-up show is **Finished** once the series is over (Ended or Canceled with nothing left to air) and **Up to date** while it runs: `caughtUpState` in `@tvseri.es/utils`, the rule every reader labels it by too (`placedListOf`, `writes.ts`).
- The first aired episodes are taken in listed order. When TMDB skips a number, the season carries `episodeNumbers` from its runtime read. Otherwise it runs from `firstEpisodeNumber` (default 1). A changed count invalidates an older listing. A zero runtime by itself says nothing about whether an episode exists.
- **In progress**: something regular watched, not caught up.
- **Resuming soon** is a subset of Up to date: leaving Up to date means leaving it too.
- **None** (nothing regular watched, or nothing aired): out of all of them. Except a show with regular episodes watched that TMDB lists nothing aired for (its premiere day inside the air-date margin, a TMDB glitch): no writer takes it out of its lists or puts it back on the watchlist; its watchlist entry is parked and a later sync places it (`cannotPlace`).
- Specials (season 0) never count.
- A show's place in its list (`createdAt`) is its last watch: the newest dated watch of a regular episode (`listPlaceOf`, by `lastWatchOf` in `@tvseri.es/utils`, the rule Up next, Paused and the library use too). A special or an "I don't remember" mark never moves it; with only undated marks, it is when the newest of them was made. A date stored before this rule is put right on the show's next watched write (the stream puts the item again); the nightly job doesn't rewrite a show already in its right list.
- **Watchlist**: a show with anything watched has its watchlist entry *parked*, not deleted. If everything is unmarked again it comes back with its original date. A watchlist entry the user removed by hand is forgotten, so an unmark never brings it back.
- Favourites are never changed automatically.
- **Stopped** (the `paused: 'stop'` pref, read through `isStopped`) is no list: a show stays in its lists while stopped, and a stopped show in none (taken out of In progress by hand) is still on the Library's Stopped shelf, counted wherever Stopped counts. A new watch of a regular episode (the user's mark routes, a Plex scrobble) ends it as Keep in the same request as the skips (`endPause` with `stops: true`, through `afterWatching` in `lib/db/prefs`), keeping `stoppedAt`. An import, Undo putting marks back (`POST /watched/batch?restore=true`) and unmarks leave it. Which writer does what is one table, `RULES` in `lib/watchLog`.

`listWrites` is pure and idempotent, so running it twice writes the same items.

## Three writers, and why

1. **In the mark request** (`syncListsForMark` through `lib/watchLog` for the user's marks, unmarks and Undo; `syncListsForSkips`): so the next screen already shows the right lists. Imports, syncs and Plex scrobbles have no screen waiting and leave it to the stream (`RULES` in `lib/watchLog`). Bounded at `MARK_SYNC_MS` (2.5 s) and at most 10 shows. It writes only if In progress, Up to date and Finished are still as it read them, so a concurrent mark's newer sync wins. It never throws; anything it can't do is left to the stream. Skips write no watched item, so no stream follows them and only this writer and the nightly job place them (the nightly job re-plans listed shows whose prefs changed in the last 48 hours).
2. **The watched stream** (`lambdas/watched.ts` → `resyncShow`): runs after every watched write, whoever made it (Plex, import, Undo import, account deletion). It is the backstop when the request timed out. Its writes are unconditional (its read is the newest), so it reads the skips again after writing and places the show once more when a skip was saved meanwhile.
3. **Nightly** (`lambdas/validateWatchedStatusQueue.ts` → `validateUserLists`): heals what the stream missed and handles what no write triggers:
   - An Up to date show moves to In progress when a new episode airs (placed now), with a 2-day margin because TMDB air dates are in the network's time zone, and to Finished once the series is over (its place kept). Outside the Monday full check, a show whose last aired episode is older than the user's latest dated watch of a regular episode is not counted (specials and "I don't remember" marks don't count as that watch); whether it is over is checked every night.
   - A Finished show that's still running (its list item says Returning Series, or its stored facts say it isn't over, so a show renewed after it was finished counts) moves to In progress when a new episode airs, the same way. With nothing new aired (a renewal) it moves to Up to date, its place kept; the reconcile does the same.
   - An In progress show whose refreshed facts list a gap is planned again under the same cap, even without a new watch. An older runtime row longer than the announced range with a zero in it is verified when it is next refreshed.
   - A listed show whose prefs changed in the last 48 hours (`updatedAt`) is planned again: the backstop for a skip whose in-request placement failed. Unlisted shows are left alone (a hand removal is never undone), and a show already where its plan puts it is not rewritten.
   - An Up to date show (or a running one still in Finished) whose next episode airs within 14 days goes to Resuming soon.
   - A show that is watched but in neither list is put back only when its newest watch is under 48 hours old (a dropped stream batch). Older, it was removed from In progress by hand, and a hand removal is never undone. Shows on the watchlist, kept or stopped are left alone too.
   - The facts of every series on In progress, Up to date and the watchlist are read again (`refreshSeriesFacts`, 20 s a user, the oldest first), so the day's views find them fresh; what the user is watching now is worked out after that, from the same facts.
   - It is capped at 50 list changes per run and 10 per user (`budget.ts`). A night with more is more likely a bug (a key or count change) than real data, and the cap keeps one from emptying everyone's lists. What it refuses heals on later nights.

Each writer covers a real gap: the request can time out, the stream can lag or drop a batch, and new episodes air without anyone writing.

## Layout

`index.ts` is the entry callers import. The rule and the nightly decisions are pure (no reads or writes, tested without the DynamoDB double); the rest reads and writes around them.

```
state.ts                 decideListState: the list state from watched, skipped and aired (pure)
writes.ts                listWrites, placedListOf, listPlaceOf: a plan to list writes (pure)
plan.ts                  planOf, cannotPlace, fromFacts: a show's plan from what was read (pure)
io.ts                    planSeriesLists and the reads behind it: the show (TMDB, else stored facts), its watched items, its skips
apply.ts                 the two executors: applyPlan (stream, unconditional), applyPlanIfUnchanged (request and nightly, conditional)
resync.ts                resyncShow: the stream's and the mark request's sync (summary + lists)
inRequest.ts             syncListsForMark, syncListsForSkips, placeIfUnlisted: bounded at MARK_SYNC_MS
budget.ts                createChangeBudget: the nightly cap
nightly/index.ts         validateUserLists: caught-up check, reconcile, counter heal, summaries
nightly/rules.ts         the nightly decisions (pure): which shows, counted or not, Resuming soon, reconcile candidates
nightly/caughtUp.ts      the caught-up check: renewals, new episodes, over
nightly/resumingSoon.ts  Resuming soon
nightly/reconcile.ts     the reconcile: what the stream missed
```
