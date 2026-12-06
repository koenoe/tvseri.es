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

The pose comes from the window size (`Pose`): ≥ 768 pt or wider than tall is wide, ≥ 560 is tall, else closed.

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
| `remote`: the Remote and the Search screen | white, the web's `remote-surface` | Remote: `.presentationBackground(.white)`; Search: a white background; both `.environment(\.colorScheme, .light)` inside |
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
| Season menu | line 24 | `Menu` with our Inter label | "Season 4 ⌃⌄" |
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
| Focus tile | still + EyePill, NEXT UP `overline` cyan + 6 pt dot, `title3` | custom |
| Section header | `title2` + 2 pt rule white/8 + bordered capsule; 44 tall | custom |
| Ticket | 78 pt stub + body, r12, white/5 | custom |
| Cast faces | 56 pt faces (48 closed and tall), 2 pt ring, "+N"; tap opens Cast & crew | `.contextMenu(menuItems:preview:)` on long press |
| Date panel | inline in its host, never a sheet; a tap applies, Undo in the toast; our own month grid (Monday first, 44 pt slots) | custom, not `UICalendarView` |
| Toast | the web's: Undo, errors with Try again, 6 s, one at a time; glass capsule in its own window, clear of the bar and fold | window-level overlay |
| Context menu | long press on every series tile, art as preview; the Remote's actions in its order, unavailable ones hidden | `.contextMenu(menuItems:preview:)` |
| Remote keys | the web's BigKey, KeyButton, WideKey, KeyRow, in the `remote-surface` steps | custom `ButtonStyle` / `ToggleStyle` |
| Empty | the web's words | `ContentUnavailableView` |
| Confirm | destructive role, sentence case | `confirmationDialog` |

### Sheets

| Sheet | Presentation | Header |
| --- | --- | --- |
| Remote | closed and tall: `.sheet`, `[.medium, .large]`, white; open wide: an anchored panel placed from the ⋯ with `anchorPreference`, 12 pt away, flipping at the fold or edge (not `.popover`, whose arrowless mode centres on its source) | series title, Close; the panel has none |
| Watch history | `.fullScreenCover`, `editor` surface | title, Close, Mark all watched `.primaryAction`; `List` sections per season |
| Episode | `.sheet` at `.large`, zooming from its tile | ‹ and › as separate circles, Close |
| Cast & crew, Synopsis | `.sheet` `[.medium, .large]`; open wide `.inspector(isPresented:)` | title, Close |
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
- **Series hero:** the art owns the first screen; the hero block hangs from its foot (32 pt above it closed and open wide, 24 above the tab bar open tall). Order: title art, meta line, progress line, Your circle line, description (1 line + Read more open wide), ★ rating beside the eye, heart, bookmark and ⋯ circles, Created by.
- Side-by-side columns share one height: `HStack(alignment: .top)`, children `.frame(maxHeight: .infinity, alignment: .top)`, the stack `.fixedSize(horizontal: false, vertical: true)`. Buttons share a bottom edge; never a button under only one of two columns.

## Motion

- System springs, sheet physics and press states everywhere; calm by default. No custom entrance animations inside overlays.
- **Zoom push:** a poster or card zooms into the series page, `.matchedTransitionSource(id:in:)` + `.navigationTransition(.zoom(sourceID:in:))`; drag down shrinks it back. The episode sheet zooms from its tile.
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

- **Tabs:** `TabView` with Home · Discover · You, plus the search tab: `Tab(role: .search)` with `.tabViewSearchActivation(.searchTabSelection)`, its own circle beside the tab capsule. Closed and open wide they sit at the foot of the vertical bar; open tall the floating bar minimises on scroll (`.tabBarMinimizeBehavior(.onScrollDown)`). The selected tab is white.
- **Search:** the web's search panel on the `remote` surface. With the vertical bar its field sits under the title (`safeAreaBar(edge: .top)`); open tall it's the system's field at the foot (`.searchable(placement: .toolbar)`). Recent searches when empty, then series and person results and the status line. A result pushes the series with its zoom.
- **You:** the member's profile with the web's tabs inside (Overview, Calendar, Library, History, Circle, Stats). A gear in its bar opens Settings. **Discover** is a placeholder until it's built.
- **Page names:** tab roots draw their name in the content as `display`; `.navigationTitle` stays for VoiceOver with `.toolbar(removing: .title)`.
- **Series page:** a push, never a sheet. System Back (and edge swipe) on the leading side; top trailing one capsule [Share · ⋯] (`ShareLink`, then ⋯, which opens the Remote). In the vertical bar: Back at the top, then that capsule. Person page: Back · Share.
- **Signed out, like the web:** no welcome screen or login wall. Home, Search, series and person pages work for everyone; Home shows no personal rows. You shows the shared signed-out screen. A mark, Watchlist or Favourite asks to sign in when tapped.

## Different from the web, and why

- **Header → tab bar and vertical bar:** the system places bars per Duo pose. The web's "no bottom tab bar" rule comes from Safari's address bar, which an app doesn't have.
- **Search overlay → search tab:** iOS 26's search tab is the native place for search; its rows stay the web's.
- **Outline pills → bordered capsules in content, glass on the floating layer;** outline circles → glass circles (HIG Buttons, Materials).
- **Hover → press states, long press and context menus:** touch.
- **Dialogs → native sheets, inspector, menus and confirmation dialogs:** headers and rows are the system's.
- **Panels are plain system glass, not tinted with the page colour:** the glass already takes on the art's colour (HIG Liquid Glass).
- **Watch history → full-screen cover:** a long, multi-part task (HIG Sheets).
- **Segmented, season menu, page control, switch → native controls.** The toggle is tinted white/50 because its knob can't turn ink; season menu rows lose the web's pink.
- **Underlined links → link + chevron:** iOS plain buttons aren't underlined.
- **Date picker dialog → inline month grid:** one overlay at a time.
- **Dynamic Type:** the web's sizes are the default and scale with the reader's text size.
- **14 pt gaps → 16;** history chip rows sit 14 apart for 44 pt targets.

## Before calling it done

- A board-or-spec-vs-build screenshot pair per Duo pose shows no differences left.
- Long titles and empty data; VoiceOver, AX3 and AX5 text sizes, Reduce Motion, Bold Text.
