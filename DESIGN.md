# DESIGN.md

How tvseri.es looks, reads and moves. The web app is the reference; a native app keeps the same identity and wording and differs only where its platform gives a reason.

The values live in code. This file says how to use them.

## Words

- UK spelling: organised, favourites, colour. Dates stay in US order (`DATE_ORDER` in `apps/web/src/lib/format/date.ts`).
- Say "series", never "show", in anything a member reads.
- Plain words. No jokes, taglines, sign-offs or quotes in the UI.
- Where wording is built: "Where rules live" in `CLAUDE.md`.

## Type and colour

- Inter for everything, Plus Jakarta Sans 800 for page names only (`font-display`). Fonts load in `apps/web/src/app/fonts.ts`.
- Use the tokens in `apps/web/src/app/globals.css`: type (`text-title-2`, `text-body`, `text-meta`…) and radii (`rounded-{px}`). Tailwind's default scale, palette and radii are cleared, so a raw value has no token to use.
- Dark only. Text is white in steps: `/80` body, `/60` meta and captions, `/40` the quietest.
- Accents: cyan is next up, progress and a positive change; pink is upcoming and premieres (`pink-light` for pink text: 4.5:1 on the fixed grounds; plain pink for dots, fills and rings).
- A series page takes its ground from its artwork's dominant colour.
- Numbers that change or stack use `tabular-nums`.
- Contrast and focus meet WCAG 2.2 AA.

## Layout

- Rows and columns that sit side by side keep even heights; a button under one column of two looks broken.
- Phones get no bottom tab bar: it fights Safari's bottom address bar.
- Safari colours its toolbar from fixed elements at the top. Nothing is fixed at the top except the header while it floats.
- What sticks to the top makes room for the floating header by its sticking point (`belowFloatingHeader.ts`), so it moves only as far as the header reaches it, never by a push from where it lies.

## Components

- One component with variants (see "Code style" in `CLAUDE.md`). When a newer design replaces an older one, update the component; don't add a variant for the old drawing.
- A line of text gets a small icon beside it. Outline by default; the filled drawing marks an "on" state (favourite, watchlist).
- Placeholders mirror what they stand in for: the same blocks, tiles and lines, never one big grey panel.
- On a profile overview an empty block never stands above one with something in it, in one column or in two (`lanePlacement.ts`; the app's `ProfileLanes`).
- A profile overview's placeholder has the layout that profile had on this device last time: the same blocks in the same lanes, the empty ones as their line, the full ones with as many rows. A first visit gets a busy profile's.
- On a series page from md the title, the actions and the cast fill the first screen, whatever the synopsis' length: the text sits low, clear of the art's faces, and what is left over is air above the title. On a laptop's window (from lg, under 1050 high) the cast's faces only peek over the foot; a higher window shows them whole (`FIRST_SCREEN`).
- A control that depends on the viewer (watched, watchlist, favourite) shows a placeholder in the first paint and its real state when the server streams it in. Never a button without its state.

## Connected apps

- A connected app is a pass. They stack in the member's own Streaming services order, Plex after them, each head 72 below the one before, the last one whole. Nothing is ever reordered.
- Press a pass and that same pass opens where it is: it only translates, the ground fades to a dark version of its colour edge to edge, and its blocks come under it (To review, what it brought in by day, Sync, the account; Plex has its own options). Go back and it returns to its own place. From 1280 the list stays: the pass leaves its row, flies into a panel beside it and opens on the way (translate and clip only, never scaled), the panel's ground fades in where it stands and the blocks come up after it. The panel is as high as what's in it and never scrolls by itself: the page does, and it stays in sight beside the list, level with the passes until the window's top or the floating header reaches it. From one pass to the next there is one ground: it goes from the one panel's height to the other's with the pass, the open one waiting under it, and the page stays where it was. The light across the face is only for a pass just connected.
- `?app=` says which one is open, so Back, Forward, a reload, a new tab and Esc mean what they always do. Opening asks the server for nothing. A press moves the pass first and React draws the rest while it moves; what an open pass covers stays laid out, so going back lays nothing out.
- The head says one short thing (`passView`); the reasons are on the opened pass. White dot: data is flowing.
- What's under a live head is `LiveZone`, its ghost in the same file: the last watched series' picture as a tile with the shared title treatment (`TitleArt`, Card at the pass's size: by the pass's own width, 500), the week at its foot. Passes under another one load their pictures once the browser is idle; opening never waits for one. Nothing else knows what's inside or how high it is.
- A ghost takes the place and size of what replaces it, in neutral fills, and never promises what may not come. What's known (a title, how it works) shows at once.

## What to binge

- A picture is as big as the time it takes, and the shorter wall lies whole in the corner of the longer one, so tonight, this weekend, this month and this season are one picture zooming. The slider and a pinch move it, a press on the corner zooms in, the keys jump.
- Every way to cut the wall is tried and the one that suits the pictures best is kept (`layoutWall`): none a sliver, none a strip, the longest series across a phone. The corner keeps the wall's own shape as far as the hours allow, so the shorter wall lies in it whole.
- The server places the walls (`lib/home/bingeWall`) and CSS draws the whole zoom from one number, `--wall-z` (`_home/binge-wall/wall.module.css`). Nothing measures the page, so the first paint is the finished wall.
- A picture is never cut at its sides, where faces are: it takes the tile's full width from the top, at least 62% of its height, and its colour comes up under the words where it ends. A tile narrower than 12:11 draws the series' poster without words (`posterImage` on the wall), any other the backdrop, also when there is no such poster or it fails to load. The opened picture follows the same rule and fades from the tile's to its own where they differ.
- A tile is `TitleArt`'s Card with the hours first under the logo; what they cover drops where the picture is narrow. The opened picture is its Feature: one press on it opens the series, and only Close and the panel's controls lie over that. In one column the whole card shares one middle.
- A member's own picks come first; everyone's fill the rest. No other row waits for them.

## New this week

- A sideways row of pictures, all the same size, nothing under them: the backdrop with the series' poster in its corner, and `TitleArt`'s Card (at the row's size) beside it with one line of facts: genre, network, how much is out. What doesn't fit drops from the end; what isn't known is left out.
- Series on a streaming service come first, the most popular first in each part. The server orders and counts; `lib/home/releaseOut.ts` words how much is out, for the app too.

## Premieres

- Upright tickets: the series' poster, which says the title, on a foot torn in two: how long until it airs, and its season and date. No title, service or button under a poster; the whole ticket is the link, and its label says the rest.
- One lead at most, first: the nearest series people know, wide on its backdrop with its logo, its genre and its service. The server picks it (`lib/home/premiereChoice.ts` in `apps/api`); without one every ticket is small. The rest go by day.
- The same for everyone, also when a row above draws a series too.
- The stub is the profile ticket's (`TicketStub`), a step smaller. Its notches are cut out of the foot, not painted in the ground's colour, because a picture lies against them.

## This week for you

- From three series up. Fewer and the row isn't there, nor its placeholder.

## Motion

- Reuse the pieces in `components/motion` (fold, swap, roll, flash, glide, page slide) and the easing tokens (`ease-out`, `ease-sheet`). Don't build a second set.
- The same kind of component moves the same way everywhere: put the motion in the shared piece, not in one place.
- Motion is never the only signal; the state also shows in colour, icon or words.
- Animate `transform` and `opacity`, and respect reduced motion.

## Before calling it done

- Look at it in the browser at phone and desktop widths, with long titles and empty data.
- A refactor changes no pixels. A visible change is one the owner asked for.
