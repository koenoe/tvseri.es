# Viewer hints (pre-paint)

Pages are cached (Cache Components), so the server HTML is the same for every visitor. Viewer-specific data streams in later. Without help, the first paint shows the wrong placeholder and the layout jumps when the data arrives. The pre-paint script makes the cached shell fit this viewer before anything is painted.

## What runs, and when

- `viewerHintsScript.ts`: an inline script at the top of the root layout's `<body>` (`components/ViewerHintsScript.tsx`), run once per document before the first paint. It reads the display cookie once (`readCookieUser`) and `localStorage` once, then sets:
  - **signed in**: a stylesheet that shows signed-in-only space, and on a profile the owner's or a visitor's placeholders;
  - `applyHtmlHints` (`htmlHints.ts`) on `<html>`:
    - `data-home`: Home's new or member layout;
    - `data-home-slot`: what Continue watching's slot drew on the viewer's last visit here (Continue watching or nothing), so its placeholder matches;
    - `data-home-sync`: whether Continue watching's slot showed a sync note on the viewer's last visit here, so its desktop ghost reserves it;
    - `data-home-week`: how many tickets Home's This week for you drew on the viewer's last visit here (`none`, `1`, `2`, `3`, `4+`): nothing held when empty, and on a phone that many ticket placeholders;
    - `data-show-prompt`: whether the "Seen it before?" prompt applies;
    - `data-show-circle`: on a series page, whether this browser's circle hint has the series, so Your circle's line is reserved;
    - `data-stats-year`: whether the year is finished, current or future (the phone's sentence placeholder);
    - `data-stats-share`: whether the year has its share card (finished, or the year in progress from December, `lastCardYear`), so its Share is reserved;
    - `data-plex`: the Plex settings card's last known shape;
    - `data-shelves`: on a Library, whether the viewer's own nav drew Stopped on their last visit here, so its ghost draws them (only the owner's ghost reads it);
    - and on a profile's overview, a stylesheet (`LANES_SHEET`) that fits the lanes' placeholders to what the profile had on the viewer's last visit here: which lane each block stood in, the empty ones as their line, the full ones' rows and Show all;
  - `applyRegionHint` (`lib/region/regionHint.ts`): Discover's "Streaming in …" line;
  - `--viewer-handle`: the header draws the username before hydration;
  - `data-flat-glass` on devices with 4 cores or fewer: the menu's glass drops its blur, which is expensive on weak hardware. Apple's WebKit is excluded because it under-reports cores, so every iPhone would lose its glass.
- `RouteHints.tsx`: runs the same `applyHtmlHints` in a layout effect on every client navigation, since the script runs once per document.
- The other inline script, for history keys, is `lib/navigation/NavigationTracker.tsx`.

## Rules

- **Cosmetic only.** The cookie and storage are readable and writable by the user. Nothing is ever authorised or hidden for privacy on a hint; the server decides that.
- **Self-contained.** The script embeds the functions with `.toString()`, so `applyHtmlHints`, `applyRegionHint` and friends must not reference anything outside themselves.
- **One way in and out.** Everything else that keeps a hint (circle, prompt, Plex, week, Home's slot, library, an overview's up-next and lanes, the history sheet's mode) reads and writes it through `hintStorage.ts`: `{ …body, u, v }`, checked against a schema on the way in. The script's own read is a cut-down copy of it, for the reason above. The region hint (`lib/region/regionHint.ts`, `{ v, u, r, t }` with its fetch time) keeps its own reader and writer, since the script embeds that reader too.
- **Small.** Every HTML response carries it; its size is pinned in `viewerHintsScript.test.ts`.
- **Never throws past a rule.** Every storage access can throw (private mode, blocked storage); the stylesheet rules run first in their own `try`, so a failing hint can't leave signed-in space hidden.
- `<html>` carries `suppressHydrationWarning` because React would report these attributes as a mismatch. That covers one element deep only.

## The viewer's day

`useLocalDay` (`useLocalDay.ts`, `dayClock.ts`) gives the viewer's local `YYYY-MM-DD`, or null on the server and during hydration, because a cached page can't know the viewer's day. It re-checks once a minute, so a tab left open past midnight moves on.
