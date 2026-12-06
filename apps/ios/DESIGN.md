# apps/ios/DESIGN.md

The iOS app's design spec. It wins over chat instructions; change it when a design decision changes. The root `DESIGN.md` (words, accents, layout, motion) applies too and isn't repeated here.

**The rule:** web production (www.tvseri.es) sets the look, content and behaviour. The app embraces native iOS (system navigation and gestures, Liquid Glass, sheets, haptics, context menus, the zoom transition, Dynamic Type, VoiceOver, the Duo's fold), uses the native component wherever one exists and never rebuilds a web widget by hand. The web is the baseline, not a ceiling: native-only capabilities (long press with previews, haptics, the fold, later widgets and Live Activities) are welcome, designed on the canvas and approved like any other design. Every deviation from the web is listed, with its reason, in "Different from the web".

Dark only. iPhone only, Duo first: closed 466 × 678, open tall 669 × 951, open wide 951 × 669 pt; also checked at 375 and 402–440 pt.

## Type

Inter (variable, opsz + wght) for content, Plus Jakarta Sans 800 for `display` only, bundled. System chrome (tab bar, navigation bars, toolbar items, menus, alerts, pickers, segmented controls, List headers) stays SF: never restyle a native component with Inter. Every token scales with Dynamic Type through `Font.custom(_:size:relativeTo:)` (`Font.kit(_:)`); open wide (≥ 768 pt) takes the second column.

| Token | Face | Closed · tall | Open wide | relativeTo | Used for |
| --- | --- | --- | --- | --- | --- |
| `display` | Jakarta 800, −0.03em | 40/48 | 56/64 | `.largeTitle` | Page names; a hero title without title art |
| `title1` | Inter 600 | 24/32 | 32/40 | `.title2` | In-page headlines |
| `title2` | Inter 600 | 20/28 | 24/32 | `.title3` | Section titles |
| `title3` | Inter 600 | 18/24 | 18/24 | `.headline` | Card titles, the season menu's label |
| `body` | Inter 400 | 16/28 | 16/28 | `.callout` | Long copy, sheet rows |
| `synopsis` | Inter 400 | 16/22 | 16/22 | `.callout` | Synopsis: 3 lines + More (5 at accessibility sizes) |
| `bodySm` | Inter 400, labels 500 | 14/24 | 14/24 | `.subheadline` | Button labels, text links |
| `tileTitle` | Inter 600 | 14/20 | 14/20 | `.subheadline` | Tile titles, `lineLimit(2, reservesSpace: true)` |
| `meta` | Inter 400 | 13/20 | 13/20 | `.footnote` | Meta lines (white/60) |
| `caption` | Inter 400, chips 500 | 12/20 | 12/20 | `.caption` | Chips, code chips |
| `overline` | Inter 600, uppercase, +0.08em | 11/20 | 11/20 | `.caption2` | Kickers: NEXT UP |
| `numeral` | Inter 700 | 24/32 | 32/40 | `.title2` | Stat numbers, countdown days |
| `numeralXL` | Inter 700, −0.01em | 48/60 | 64/76 | `.largeTitle` | Countdown hero number |

- Numbers that change or stack: `.monospacedDigit()` (Inter's `tnum`).
- Bold Text (`legibilityWeight == .bold`): Inter steps up one weight.
- The decorative episode number (`watermark`, 120 / 200 pt, 7.5%) uses a fixed size and `accessibilityHidden(true)`.

## Spacing and grid

Scale: 2 · 4 · 6 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 64 (`Spacing.s*`).

| Token | Closed · tall | Open wide | Use |
| --- | --- | --- | --- |
| `page` | 32 | 32 | Page margin, inside the safe area |
| `section` | 48 | 64 | Between sections |
| `headGap` | 24 | 24 | Section header to content |
| `gutter` | 12 | 16 | Rows and grids |
| `cardPad` | 16 · 24 large | 16 · 24 large | Card padding |
| `metaGap` / `iconGap` | 16 / 6 | 16 / 6 | Meta items / icon to its text |
| `chipGap` | 8 across · 14 down | same | History chips keep 44 pt targets |
| `fold` | 40 band | 40 band | Fixed controls stay out |

| Pose | Columns | Poster rows | Bars |
| --- | --- | --- | --- |
| Closed | 2 | 140 wide, 2 + peek | Vertical bar on the right |
| Open tall | 4 | ≈ 172 wide, 3 + peek | Floating tab bar at the bottom |
| Open wide | 2 panes split at the fold, 2 columns each | ≈ 188 wide, 4 + peek | Vertical bar on the right |

The pose comes from the window size (`Pose`): ≥ 768 pt or wider than tall is wide, ≥ 560 is tall, else closed. It is measured once at the app's root (`windowLayout()`) with the fold split (`leadingPane`, from `reservedRegions(kind: .division)`), and every screen and sheet reads it from its first frame.

**One view tree across poses.** Pose is a layout parameter: a pose change re-lays out the same views, never swaps them. No `if pose` branch around a whole subtree and no `.id(pose)`; a view switches arrangement through a `Layout` (`FoldPanes`: side by side or stacked) or values (widths, columns, type sizes). State, scroll positions and loaded data survive folding; picture URLs and decode sizes are fixed per slot class, so nothing reloads or re-decodes. No view measures its own position to find the fold.

## Radii

| Token | pt | Use |
| --- | --- | --- |
| `r2` | 2 | Progress track, segments, section rule |
| `r6` | 6 | Code chip |
| `r9` | 9 | Episode chip |
| `r10` | 10 | Poster up to 160 wide |
| `r12` | 12 | Backdrop tile, still, ticket, poster over 160 |
| `r16` | 16 | Card |
| `capsule` | ∞ | Every button, pill, chip, segmented control |
| `sheet` | system | Sheets and anything within 16 pt of a sheet or display edge: `ConcentricRectangle()` |

Inner radius = outer radius − inset, never below 4.

## Colour

Asset-catalog colours, dark only, app tint `.tint(.white)`.

| Token | Value | Use |
| --- | --- | --- |
| `ground` | #1c2223 | Tab roots |
| `seriesGround` | the series' backdropColor from the API (already contrast-clamped), `Color(ink:)` | Series page ground; falls back to `ground` |
| `groundDeep` | #161b1c | Panels and chips set into the ground |
| `ink` | #171717 | Labels on white |
| white steps | 100 · 80 · 60 · 40 · 20 · 14 · 12 · 10 · 8 · 5 % | Titles · body · meta · disabled · disabled fill · unlit segments · track · code chip, rim · tonal fill, rule · ticket fill |
| `cyan` | #00ffff | Next up and progress you own |
| `pink` / `pinkLight` | #ff0080 / #ff4da6 | Upcoming and premieres; `pinkLight` for text below 18 pt semibold |
| `star` | #fde047 | The IMDb star only |
| taste levels | the web's six | Taste meter and its word only |

- Cyan and pink are small accents only (a dot, a word, a ring, one bar), a few per screen. No cyan or pink surface, bar or button.
- white/40 is for disabled and placeholder states only (3.7:1).

### Materials

| Surface | Look | SwiftUI |
| --- | --- | --- |
| Floating controls: bars, Back, toolbar circles, hero circles | Liquid Glass, regular, interactive | `.glassEffect(.regular.interactive(), in:)`; neighbours in one `GlassEffectContainer` |
| `panel`: series sheets at partial height, inspectors, Settings | plain system sheet glass, no tint | default sheet background; inspectors `.background(.regularMaterial)` |
| `remote`: the Remote | white, the web's `remote-surface` | `.presentationBackground(.white)`, `.environment(\.colorScheme, .light)` inside |
| `editor`: Watch history, Episode | the web's solid mixes of the series' colour | `seriesGround.mix(with: .white, by: 0.03)`; Episode: its still under the web's dim |
| Pills over art (EyePill, Last watched) | standard material + the web's tint | `.background(.ultraThinMaterial, in: .capsule)` |
| Buttons inside content | white/8 fill + white/16 hairline | `.buttonStyle(.bordered)` |

No clear glass, no glass cards or panels, no glass on glass, no tinted glass.

## Icons

Every icon we draw is a tvseri.es line icon from the web's set (`apps/web/design/icons`), generated into the asset catalog as `Glyph` by `apps/web/scripts/generate-icons.mjs` (template images, with a heavier stroke for Bold Text). Outline by default, filled for an on state. SF Symbols appear only where the system draws them. Icon-only buttons keep a title for VoiceOver.

## Buttons and controls

| Control | Sizes (hit 44) | Native API | Where |
| --- | --- | --- | --- |
| `PrimaryCapsule` (white, ink label) | lg 44 · md 40 | custom `ButtonStyle` | One per screen at most; never destructive |
| Glass capsule | lg 44 · md 40 | `.glassEffect(.regular.interactive(), in: .capsule)` | Floating layer only |
| `BorderedCapsule` | lg 44 · md 40 · sm 36 | `.buttonStyle(.bordered)` + `.buttonBorderShape(.capsule)` | Inside content |
| Glass circle | 48 hero · 44 · 32 tiles · 30 sheet toolbar | `.glassEffect(.regular.interactive(), in: .circle)`, `.labelStyle(.iconOnly)` | Hero eye, heart, bookmark, ⋯; sheet Close |
| `EyePill` | 36 · tile 32 | custom `ButtonStyle` over `.ultraThinMaterial` | Mark watched; the date once watched |
| Text link | line 20 | `Button` `.plain` + trailing chevron | "See full history ›" |
| Segmented | system | `Picker` `.segmented` | History modes |
| Season menu | line 24 | `Menu` with our Inter label; each row a `Toggle` (checkmark) titled with the season, its subtitle the state then the count ("E04 Fri · 9 episodes", "10 episodes"; no year: the header has it). Never `.badge`: menus don't draw it | "Season 4 ⌃⌄" |
| `FoldPill` | 44 in a 56 row | custom `ButtonStyle`: 1 pt dashed white/22 capsule (`strokeBorder` with a dash), `bodySm` 500 white/80, 15 pt chevron 8 after; pressed white/6 + 0.96 | The wall's "Show all N episodes" / "Show fewer" (the web's `FOLD_PILL`) |
| Page control | system | `UIPageControl` + `UIPageControlTimerProgress`, wrapped once | Spotlight |
| Toggle | system | `Toggle` in a List row, `.tint(.white.opacity(0.5))` | Settings, Stopped |

- Pressed scales to 0.96; disabled drops to 30% (primary: white/20, label white/60); loading puts a `ProgressView` in the icon slot.
- Labels are one line, never truncated, never in a fixed width. A row that can't fit stacks through `ViewThatFits`.
- On: a capsule turns white with an ink label; a circle shows the filled icon and a 2 pt white ring.

## Components

The web's components, translated one to one; custom only where nothing native exists.

| Component | Spec | Native API |
| --- | --- | --- |
| Progress line | 4 pt track white/12, white fill, `meta` text + chevron; one 44 pt button that opens Watch history | `Button` |
| Season line | 4 pt per episode, gap 2; watched white, next cyan/55, not aired 1 pt pink outline | custom; tap, drag and long press |
| Episode chips | 30 tall, r9, `caption` 500 tabular, min 44 wide | `LazyVGrid(.adaptive(minimum: 44))` |
| Meta items | `meta` white/60, 13 pt line icon, gap 6, items 16 apart | `HStack` |
| Code chip | 22 tall, r6, white/10, `caption` 500 tabular | custom |
| Poster tile | 2:3, r10, 1 pt white/10 rim; `tileTitle` 2 lines reserved + `meta` | `Picture(.poster)` |
| Backdrop tile, still | 16:9, r12 | `Picture(.still)` |
| Focus tile | still + EyePill, NEXT UP `overline` cyan + 6 pt dot, `title3`, overview `bodySm` white/80 (2 lines; 3 standing tall), meta, what's left `meta` white/80; 16 in, 8 apart | custom |
| Episode tile | still meeting the top (r12 tile, white/5), EyePill on the still's foot 20 in and 16 up; 16 in, 8 apart: code + title one line in `tileTitle`, overview `meta` white/80 2 lines, meta; the `watermark` low right, cut by the edge | custom |
| Episode wall | the web's grid in row flow: closed one column (content height), held tall two to a row, open wide Focus 2 × 2 on the left display with two tiles beside it, then a tile a display; tiles in a row share its height; rows the gutter apart | `HStack`/`FoldPanes` + `.fixedSize(horizontal: false, vertical: true)` |
| Section header | `title2` + 2 pt rule white/8 + bordered capsule; 44 tall | custom |
| Ticket | 78 pt stub + body, r12, white/5 | custom |
| Cast faces | Guide · Components: closed and held tall the web phone's six slots at 48 pt, over by 10; open wide 56 pt over by 6, as many as fit the hero column; 2 pt white ring; "+N" in a same-size `groundDeep` circle, 13 pt semibold tabular; tap opens Cast & crew | `HStack(spacing: -overlap)` in `ViewThatFits`; `.contextMenu(menuItems:preview:)` on long press |
| Cast & crew rows | Overlays · Panels: face 44 (56 open wide), `tileTitle` name, role `caption` (`meta` open wide) white/60, 8 above and below, 12 between (16 open wide); sticky overlines; 20 cast and 6 a crew section, then the web's 48 pt "Show all N" bar | `LazyVStack(pinnedViews: [.sectionHeaders])` |
| Lower band | Storyline, keywords and Information on the page colour under black/10 (the web's `LOWER_BAND`), edge to edge and on past the foot; 24 in at the top | `.background` |
| Date panel | inline in its host, never a sheet; a tap applies, Undo in the toast; our own month grid (Monday first, 44 pt slots) | custom, not `UICalendarView` |
| Toast | the web's: Undo, errors with Try again, 6 s, one at a time; glass capsule in its own window, clear of the bar and fold | window-level overlay |
| Context menu | long press on every series tile (posters, backdrop tiles, tickets, the pick card): the tile itself lifts as the preview, in its own radius; the Remote's keys (`RemoteKey`) in its order and groups (Watched next episode · Edit watch history…, favourites, watchlist · Wait, Stopped watching), our line icons leading, unavailable keys hidden; signed out the web's four keys, each asking to sign in; signed in none until marking lands | `.seriesContextMenu(in:)`: `.contentShape(.contextMenuPreview, _:)` + `.contextMenu` |
| Remote keys | the web's BigKey, KeyButton, WideKey, KeyRow, in the `remote-surface` steps | custom `ButtonStyle` / `ToggleStyle` |
| Empty | the web's words | `ContentUnavailableView` |
| Confirm | destructive role, sentence case | `confirmationDialog` |

### Hero shade

The web's G1 "Ambient" shade (`components/background/heroShade.ts`) for the Spotlight and the series hero (`HeroShade`, `HeroShadeRecipe`), as one recipe for every pose. Lengths are fractions of the hero box's height H, taken from the web's phone values on its phone band (show 520, Spotlight 470):

| Layer | Show | Spotlight |
| --- | --- | --- |
| Sharp art's mask (alpha at % of H) | 1 at 0, 1 at 42, 0.5 at 64, 0 at 90 | 1 at 0, 1 at 46, 0.55 at 68, 0 at 92 |
| Ambient glow past the foot (`reach`) | 200/520 · H | 220/470 · H |
| Ambient blur | 44/520 · H | 44/470 · H |
| Glow fade | clear 120/band · H above the foot, colour 55% 80/band · H below it, colour at the glow's foot | same |
| Header tint (half-bright colour) | 50% at 0, 30% at 56/band · H, 0 at 130/band · H | same |
| Left side tint (the web desktop's) | 0.78 at 0, 0.6 at 22%, 0.3 at 44%, 0 at 66% of the width | 0.55 at 0, 0.3 at 28%, 0 at 55% |

The side tint's strength follows the box's shape: 0 when it's as tall as wide or taller, 1 from 4:3 landscape, linear between (`HeroShadeRecipe.sideStrength`), so it grows as the Duo unfolds with no step. The ambient is TMDB's 300 px backdrop.

### Sheets

| Sheet | Presentation | Header |
| --- | --- | --- |
| Remote | every pose for now: `.sheet` with one detent, the keys' measured height (`.presentationDetents([.height(h)])`; no larger detent, a swipe up never grows it; owner 6 Dec), white; later open wide: an anchored panel placed from the ⋯ with `anchorPreference`, 12 pt away, flipping at the fold or edge (not `.popover`, whose arrowless mode centres on its source) | series title, Close; the panel has none |
| Watch history | `.fullScreenCover`, `editor` surface | title, Close, Mark all watched `.primaryAction`; `List` sections per season |
| Episode | `.sheet` at `.large`, zooming from its tile | ‹ and › as separate circles, Close |
| Cast & crew | Overlays · Panels: `.sheet` `[.medium, .large]`; open wide the page's `.inspector(isPresented:)` from the fold to the edge | "All cast & crew" (open wide with the web's subtitle "Tulsa King · 394 people"), Close |
| Synopsis | Overlays · Panels: `.sheet` as tall as its text (the web's phoneHeight "fit", `.height(measured)`, the system stopping it at large); open wide the same inspector, Read more swapping its content | "Synopsis" (open wide the series under it), Close |
| I'm up to… | `.sheet` `[.large]` | Cancel, confirm `.confirmationAction` |
| Settings | `.sheet`, `List` `.insetGrouped`; Sign out at the foot | title, Close |

- Every sheet: `NavigationStack`, inline centred `.navigationTitle`, `.presentationDragIndicator(.visible)`, swipe down dismisses.
- Close is a 30 pt glass circle with a 13 pt semibold xmark at the trailing top (`.cancellationAction`, 44 pt hit). Toolbar circles are separate `ToolbarItem`s with `.sharedBackgroundVisibility(.hidden)`, 8 pt apart, never merged into one capsule.
- One overlay at a time; a confirm over a sheet is the one exception. Cancel and Done only where something is saved.

## Safe areas and the fold

- Never pad to guess a bar's inset: the page margin sits inside the safe area, and art runs under bars with `.ignoresSafeArea()` or `backgroundExtensionEffect()`.
- The fold is a 40 pt band (x 455–495 open wide, y 455–495 open tall). Read it with `reservedRegions(kind: .division)`, options `.includeInactive`, checking `isActive`; never hard-code it.
- Fixed controls, toasts, the Remote panel and inspectors stay out of the band; scrolling content may cross it. An inspector starts right of the fold.
- The system keeps sheets, alerts and context menus clear of the fold.

## Layout per pose

- **Closed:** the web's phone layout, made native.
- **Open tall:** the same layout, 4 columns; the tab bar floats at the bottom.
- **Open wide:** full width: wide heroes and rows running under the vertical bar, two panes meeting at the fold band.
- **Series hero:** the art owns the first screen; the hero block hangs from its foot (32 pt above it closed and open wide, 24 above the tab bar open tall). Order: title art, meta line, progress line, Your circle line, description, ★ rating beside the eye, heart, bookmark and ⋯ circles; Created by and the faces start the next screen. The description spans the content width closed and held tall (three lines, Read more under them); open wide it takes the web's width rule (`HERO_DESCRIPTION`: 973 of the 1216 page, four fifths of the page's content width, crossing the fold) on one line in `body` with Read more beside it, while the logo, meta line, rating and circles keep the left display.
- Side-by-side columns share one height: `HStack(alignment: .top)`, children `.frame(maxHeight: .infinity, alignment: .top)`, the stack `.fixedSize(horizontal: false, vertical: true)`. Buttons share a bottom edge; never a button under only one of two columns.

## Motion

- System springs, sheet physics and press states everywhere; calm by default. No custom entrance animations inside overlays.
- **Zoom push, one rule for every entrance:** tiles, posters, cards and the Spotlight's whole slide zoom into the series page (`seriesZoomSource(_:)` → `.matchedTransitionSource(id:in:)` + `.navigationTransition(.zoom(sourceID:in:))`); Back or drag down shrinks it back into the same source. The source ID is the `SeriesRoute` (series + row, the slide's index for the Spotlight), unique on screen. From the full-bleed Spotlight the source is already the hero's band, so the art stays in place and only grows to the hero's height: hero continuity through the native zoom. The Spotlight holds its slide (no auto-advance) from the tap until Home shows again, so the zoom back lands on the slide it left. The episode sheet zooms from its tile.
- **Ground:** the series page's ground is the opening tile's API colour from the zoom's first frame (`SeriesRoute.color`), then the series' own; the hero's words and controls fade in over it (placeholder → page, 0.3 s ease-out). Push and pop crossfade one ground into the other; nothing flashes the app's ground in between.
- **Mark watched:** the EyePill's state change with `.sensoryFeedback(.success)`; toggles get `.selection`.
- **Elastic hero:** the art stretches on overscroll (`visualEffect`).
- **Remote panel:** scale 0.92 → 1 + fade from the ⋯'s centre, 0.18 s, the web's curve.
- **Spotlight:** auto-advance with the page control's timer; pauses on touch, with Reduce Motion and with VoiceOver.
- Context menu previews keep the tile's radius as they lift.
- Reduce Motion: nothing travels, fades stay.

## Loading

- A screen's first frame is its real components on a placeholder answer, `.redacted(reason: .placeholder)`: the same blocks, tiles and lines as the loaded page, never one panel or a spinner.
- The web's ghost pulse: opacity 1 → 0.4 over 1.2 s, ease in-out, autoreversing, one layer per screen (`ghostPulse()`); placeholders are untouchable and hidden from VoiceOver.
- Pictures fade in over 0.6 s once decoded; title art has no ghost behind it.
- Nothing moves when the answer lands: frames, aspect ratios and reserved title lines are fixed up front.
- Reduce Motion: the pulse rests at full and pictures appear without a fade.
- A spinner appears only inside a loading button.

## Navigation

- **Tabs:** `TabView` with Home · Discover · You. Closed and open wide they sit in the vertical bar; open tall the floating bar minimises on scroll (`.tabBarMinimizeBehavior(.onScrollDown)`). The selected tab is white.
- **Search:** being designed; not in the app yet.
- **You:** the member's profile with the web's tabs inside (Overview, Calendar, Library, History, Circle, Stats). A gear in its bar opens Settings. **Discover** is a placeholder until it's built.
- **Page names:** tab roots draw their name in the content as `display`; `.navigationTitle` stays for VoiceOver with `.toolbar(removing: .title)`.
- **Series page:** a push, never a sheet. System Back (and edge swipe) on the leading side; top trailing one capsule [Share · ⋯] (`ShareLink`, then ⋯, which opens the Remote). In the vertical bar: Back at the top, then that capsule. Person page: Back · Share.
- **Signed out, like the web:** no welcome screen or login wall. Home, series and person pages work for everyone; Home shows no personal rows. You shows the shared signed-out screen. A mark, Watchlist or Favourite asks to sign in when tapped.

## Different from the web, and why

- **Header → tab bar and vertical bar:** the system places bars per Duo pose. The web's "no bottom tab bar" rule comes from Safari's address bar, which an app doesn't have.
- **Outline pills → bordered capsules in content, glass on the floating layer;** outline circles → glass circles (HIG Buttons, Materials).
- **Hover → press states, long press and context menus:** touch.
- **Dialogs → native sheets, inspector, menus and confirmation dialogs:** headers and rows are the system's.
- **Panels are plain system glass, not tinted with the page colour:** the glass already takes on the art's colour (HIG Liquid Glass).
- **Watch history → full-screen cover:** a long, multi-part task (HIG Sheets).
- **Segmented, season menu, page control, switch → native controls.** The toggle is tinted white/50 because its knob can't turn ink; season menu rows lose the web's pink.
- **Underlined links → link + chevron:** iOS plain buttons aren't underlined.
- **Date picker dialog → inline month grid:** one overlay at a time.
- **Dynamic Type:** the web's sizes are the default and scale with the reader's text size.
- **Hero shade: one proportional recipe instead of the web's phone/desktop split at 768** (owner, 6 Dec): the Duo crosses 768 live as it unfolds, and a step there would swap the shade mid-gesture. See "Hero shade" under Components.
- **14 pt gaps → 16;** history chip rows sit 14 apart for 44 pt targets.

## Before calling it done

- A board-or-spec-vs-build screenshot pair per Duo pose shows no differences left.
- Long titles and empty data; VoiceOver, AX3 and AX5 text sizes, Reduce Motion, Bold Text.
