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
- Accents: cyan is next up, progress and a positive change; pink is upcoming and premieres (`pink-light` for small pink text, to keep 4.5:1).
- A series page takes its ground from its artwork's dominant colour.
- Numbers that change or stack use `tabular-nums`.
- Contrast and focus meet WCAG 2.2 AA.

## Layout

- The page container is `max-w-page` (1280px with its padding, a 1216px column). Don't widen it.
- Rows and columns that sit side by side keep even heights; a button under one column of two looks broken.
- Phones get no bottom tab bar: it fights Safari's bottom address bar.
- Safari colours its toolbar from fixed elements at the top. Nothing is fixed at the top except the header while it floats.

## Components

- Primitives live in `apps/web/src/components/ui` (native `<dialog>`, the Popover API, Motion; no component library). `/dev/style-guide` shows them in `next dev`.
- One component with variants (see "Code style" in `CLAUDE.md`). When a newer design replaces an older one, update the component; don't add a variant for the old drawing.
- Icons are line glyphs from `components/ui/icon`. A line of text gets a small icon beside it. Outline by default; the filled drawing marks an "on" state (favourite, watchlist).
- Placeholders mirror what they stand in for: the same blocks, tiles and lines, never one big grey panel.
- A control that depends on the viewer (watched, watchlist, favourite) shows a placeholder in the first paint and its real state when the server streams it in. Never a button without its state.

## Motion

- Reuse the pieces in `components/motion` (fold, swap, roll, flash, glide, page slide) and the easing tokens (`ease-out`, `ease-sheet`). Don't build a second set.
- The same kind of component moves the same way everywhere: put the motion in the shared piece, not in one place.
- Motion is never the only signal; the state also shows in colour, icon or words.
- Animate `transform` and `opacity`, name the properties (no `transition: all`), and respect reduced motion.

## Before calling it done

- Look at it in the browser at phone and desktop widths, with long titles and empty data.
- A refactor changes no pixels. A visible change is one the owner asked for.
