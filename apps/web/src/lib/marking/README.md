# Marking

Every mark, unmark, skip and list change goes through one path: a control → `useMarking()` (`useMarking.tsx`) → the command layer (`commands/`) → a server action (`actions.ts`) → the write core (`server/write.ts`, `writeMarks`) → the API. The Library's bulk edits skip `useMarking()` and the command layer: `useBulk()` (`bulk.ts`) calls the `bulkLibrary` action directly, with its own optimism, toast and Undo. The actions only parse, read the cookie's viewer (`auth/viewerContext.ts`) and call the core, so another adapter (a native app's route handler, with a Bearer token) runs the same rules. With `?include=state` the API's watched, list and prefs writes also answer the touched shows' new state (`WriteState` in `@tvseri.es/schemas`); the web doesn't ask for it. Signed out, every press opens the sign-in prompt and writes nothing. One path keeps the rules below in one place.

## The command layer

`createMarkingCommands` (`commands/index.ts`) builds every command family over one write core, so one merge run and one write chain per show serve them all:

- `core.ts`: the sign-in guard; `command` (a press's toast, the end of a merge run, its culmination); `run` (optimistic ops → the show's write chain → settle, or keep what saved and roll back the rest with Try again); `savePrefs`.
- `undo.ts` and `notThisShow.ts`: Undo and the toasts that carry it.
- `marks.ts` (the eye, painted runs, picker dates and the mark toast), `picker.ts` (`setWhen`), `scope.ts` (a season or the whole series, Seen it, first tracking, the welcome's Remove: `unmarkScope`), `markUpTo.ts`, `markNext.ts`.
- `pause.ts` (stop, snooze, resume; `stopFor.ts` moves the lists), `prefs.ts` (wait, Never for this show), `lists.ts` (heart and bookmark).
- `refuseUnavailable.ts`: every command refuses a show whose marks failed to load.

Each file's tests sit beside it, over `testing/commandsHarness.ts` (examples) and `testing/markingServer.ts` (a fake API for the property tests).

## States

An episode is **watched** (with a date), **watched, date unknown** ("I don't remember"), **skipped**, or nothing (`episodeState` in `progress.ts`). A watched record always beats a skip.

- **Next up**: the first aired regular episode that's neither watched nor skipped.
- **Finished**: at least one episode watched, and every aired regular episode watched or skipped. **In progress**: at least one watched, not finished. Nothing watched: neither. A fully skipped show never counts as finished.
- **Caught up** isn't stored: it's shown when there's no Next up and the show is still running, because it changes with every new airing.
- **Specials** (season 0) never count: not for progress, Next up, finished, lists, counters or stats. They are optional viewing and would otherwise block "finished". They can still be marked one by one.

The API applies the same rule for lists: `apps/api/src/lib/listSync/state.ts`.

## Marking and dates

- The eye on one episode: watched → unmark; anything else (skipped included) → mark "Just now".
- After a single "Just now" mark on the show page (not in the watch-history sheet), the toast offers "Mark the N before too" (aired, unwatched, unskipped earlier episodes of that season; `openBefore`). Not for season 0, and not once the show's "Never for this show" is set.
- Quick "Just now" marks of next-door episodes in one season of one show, within 2 minutes, merge into one toast (a mark away from the run, or in another season, starts its own); one Undo undoes them all (`createMergeRun` in `toasts.ts`). Any other command ends the run. This stops a toast storm while ticking through a binge.
- Date choices (`when.ts`): Just now · Yesterday (same clock time) · Last weekend (Saturday 21:00) · a picked day (21:00 local, never in the future) · On release day (local noon of the air date, `server/batch.ts`) · I don't remember. Dates before 2000 are refused (`packages/schemas/src/watched.ts`).
- "I don't remember" counts for progress, lists and all-time totals, but never appears in History or year stats: an undated watch can't belong to a year.
- Marking a watched episode again overwrites it; that's how re-dating works. The eye never does this by accident because it unmarks a watched episode.
- **Skipped stays skipped**: only an explicit unskip (the picker's Not watched) or a mark of that episode itself (the eye, a chip, a painted run, the picker, a Plex scrobble, an import) changes a skip. Season, whole-show and date-all marks leave it.
- Season or whole-show eye: anything aired open (neither watched nor skipped) → mark it Just now, skips left skipped (the API's scope mark leaves them too, `recordScopeMark` in `lib/watchLog`); done (one watched and nothing aired open, `isDone` in `@tvseri.es/utils`: the show's Finished rule) → unmark every watched one, the skips stay. The season's "Watched" (the facts line, the season dropdown, the sheet's Mark/Unmark season) reads the same rule. A scope mark settles with the watched set the API answers with, not the tab's guess. The whole-show unmark removes every regular episode and keeps the specials, which count nowhere it is about (`eraseMarks` in the API's `lib/watchLog`); its Undo puts back exactly what it removed.
- "I'm up to…" (`markUpTo`): marks every open aired episode up to the target (earlier seasons too), then unmarks watched episodes after it in the target's season only. It is one run: the unmark is sent only after the mark saved, and Try again redoes both.
- "Seen it" / "Finished it all" mark every open aired episode as "I don't remember"; existing dates are kept, skips stay.
- The watch-history sheet's calendars date what's open: the whole series' one every open aired episode, a season's one its aired episodes (watched ones re-dated); skipped ones stay skipped.
- A show with a regular episode watched can't be put on the watchlist: the API would take it off again at the next mark. Specials alone don't count.

## When things go wrong

- Changes show at once (`store.ts`: a server `base` plus optimistic `pending` ops). If the API fails, they roll back with "Couldn't save that. It's back as it was." and Try again. A partial save keeps what saved (watched, unmarked, skipped and unskipped; a skip the API refused never) and rolls back the rest (`savedOps` in `chain.ts`).
- Undo restores exactly the episodes it touched: date, no-date flag, a known service (Plex) and the import it came from, so Undo import can still remove it (`restoreOps` in `state.ts`). An episode TMDB no longer lists comes back from the record itself (its number and minutes, `server/batch.ts`).
- Writes for one show run strictly in order (`createChains` in `chain.ts`). A seed older than the store's `version` is ignored, so stale page data (an old RSC payload on Back) can never undo a newer mark; every settled write, a multi-request one and one that saved part included, moves `version` to its server time (`sequence` in `chain.ts`).
- The press gate (`pressGate.ts`): the second click of a multi-click never counts, and a control is inert while its own write is out. Marking moves things under the pointer (the Next up pill re-renders in place), so a double tap would otherwise press what slid in.
- If a show's marks failed to load (`SeriesBase.unavailable`), every command on it is refused ("Your progress for this series didn't load…"), so a toggle can't delete marks the page couldn't see.

## Limits

- Only episodes that exist and have aired are sent (`hasEpisodeAired` with the live date: the cached flag can lag on release day; an episode counts as aired from the start of its UTC air day); others fail like a partial save. Undo restores skip this check: they re-create records the viewer already had.
- A whole-show mark takes up to 1,000 aired episodes (`MAX_EPISODES_PER_SERIES_MARK`, a 413 above it); larger shows are marked season by season.
- One action takes up to 2,000 episodes (`MAX_EPISODES_PER_MARK_ACTION`); bigger sets are split automatically.

## What changes automatically

List placement (In progress, Finished, Resuming soon, the watchlist) is the API's job: see `apps/api/src/lib/listSync/README.md`. In short: after a mark the show moves between In progress and Finished by the rule above, and leaves the watchlist as soon as a regular episode is watched (it comes back when none is). In this tab, In progress and Finished follow when the write saves; the show's watchlist state changes with the mark itself (`applyPending` in `state.ts` draws the entry as parked, and the controls read it so) and rolls back with it. The controls, Up next, Catching up and Almost done draw a press by the API's own rules (`seriesViewerState`, `upNextPlaceOf`, `catchingUpRunOf`, `almostDonePlaceOf` in `@tvseri.es/utils`), so the frame before the server answers is the answer (marking-51). The two lanes read which seasons are all out, and the counts a day-old seed may lag on, from the show's Up next item (`upNextProofOf`) and the codes a row sends (Catching up's last waiting episode too). A Watchlist shelf tile marked from its Remote leaves when the Remote closes, its count moving to Watching (or Finished). For a show started before the page loaded the store doesn't know the parked entry, so Undo back to nothing watched shows it on the watchlist only after a reload. Favourites never change automatically.

Stopped (`paused: 'stop'`, the Remote's Q, Paused's Stopped, Stop all; read through `isStopped`) keeps the show in its lists but out of every lane, Coming up and the calendar, and the API records where (`stoppedAt`). The commands `stop` and `resume` (Watching again: Keep) change the store's `stopped` map and the library ids' `stopped` at once (`stopFor`), and the seeded view's prefs for the Remote and the hero line. A new watch of a regular episode ends a stop as Keep: the user's mark and a Plex scrobble, not Undo putting marks back (the web sends `restore`) or an import. In this tab the mark ends it at once (its toast adds "Watching again"), and it is stopped again if nothing saved; a Stopped shelf tile leaves after the mark. Undo of that mark stops the show again at the same place and month (`stopRestoredBy`). Shows not watched for 90 days appear under Paused (`buildPaused`, `packages/utils/src/overview/paused.ts`).

Plex scrobbles (`apps/api/src/lambdas/scrobble.ts`) count only watched episodes from a TV library. They are dated when the webhook was queued, so retries and redrives keep the real date. They carry the source "Plex", overwrite an existing mark and clear a skip like any other mark.
