# apps/ios/DESIGN.md

The iOS app's design spec. It wins over chat instructions; change it when a design decision changes. The root `DESIGN.md` (words, accents, layout, motion) applies too and isn't repeated here.

**The rule:** web production (www.tvseri.es) sets the look, content and behaviour. The app embraces native iOS (system navigation and gestures, Liquid Glass, sheets, haptics, context menus, the zoom transition, Dynamic Type, VoiceOver, the Duo's fold), uses the native component wherever one exists and never rebuilds a web widget by hand. The web is the baseline, not a ceiling: native-only capabilities (long press with previews, haptics, the fold, later widgets and Live Activities) are welcome, designed on the canvas and approved like any other design. Every deviation from the web is listed, with its reason, in "Different from the web".

Dark only. iPhone only, Duo first: closed 466 × 678, open tall 669 × 951, open wide 951 × 669 pt; also checked at 375 and 402–440 pt.

## Type

From Guide · Typography. Inter (variable, opsz + wght) for everything we write, Plus Jakarta Sans 800 for `display` only, bundled. System chrome (tab bar, navigation bars and titles, toolbar items, menus, alerts, confirmation dialogs, pickers, segmented controls, List section headers and footers) stays SF: never restyle a native component with Inter. One table; a place overrides size, line or tracking only where the web sets an arbitrary value, through `kitFont(_:size:lineHeight:tracking:)`, named in its component row. Every token scales with Dynamic Type through `Font.custom(_:size:relativeTo:)` (`kitFont(_:)`), with the web's own step at 768: closed (466) and tall (669) take the phone sizes, open wide (951) the larger ones.

| Token | Face | Closed · tall | Open wide | Tracking | relativeTo | Used for |
| --- | --- | --- | --- | --- | --- | --- |
| `display` | Jakarta 800 | 40/48 | 56/64 | −0.03em | `.largeTitle` | Page names; the hero or Spotlight title where title art is missing (1 line closed and tall, 2 open wide) |
| `title1` | Inter 600 | 24/32 | 32/40 | — | `.title2` | In-page headlines: Today's feature, Get started, a sheet's hero line; the episode title below 896 (open wide it's 48 bold, −0.03em: the Episode row) |
| `title2` | Inter 600 | 20/28 | 24/32 | — | `.title3` | Section titles; the premiere stub count |
| `title3` | Inter 600 | 18/24 | 18/24 | — | `.headline` | Card titles: Up next card, ticket title, Pick result; the season menu's label |
| `body` | Inter 400 | 16/28 | 16/28 | — | `.callout` | Long copy, sheet rows; Spotlight hook (1 line) |
| `synopsis` | Inter 400 (the web's `HERO_DESCRIPTION_TEXT`: `bodySm` on a 22 line on phones, `body` from 768) | 14/22 | 16/28 | — | `.callout` | Synopsis, white/85 closed and tall, white/80 open wide: 3 lines + More (5 at accessibility sizes) |
| `bodySm` | Inter 400, labels 500 | 14/24 | 14/24 | — | `.subheadline` | Button labels (500), text links (500), small paragraphs |
| `tileTitle` | Inter 600 | 14/20 | 14/20 | — | `.subheadline` | Poster tile titles, `lineLimit(2, reservesSpace: true)`; the compact episode rows (the web's `WallCompact`). Episode wall tiles take `body` 600 (16/28, the web's `TileTitle`), one line |
| `meta` | Inter 400 | 13/20 | 13/20 | — | `.footnote` | Meta lines (white/60), progress line, card facts, EyePill primary |
| `caption` | Inter 400, chips 500 | 12/20 | 12/20 | — | `.caption` | Chips, code chips, ticket captions, EyePill on tiles |
| `overline` | Inter 600, uppercase | 11/20 | 11/20 | +0.08em | `.caption2` | Kickers: NEXT UP, TODAY'S FEATURE, OUT NOW |
| `numeral` | Inter 700, tabular | 24/32 | 32/40 | — | `.title2` | Stat numbers, countdown days |
| `numeralXL` | Inter 700, tabular | 48/60 | 64/76 | −0.01em | `.largeTitle` | Binge "All done" date, the countdown hero number |

| Component | Style | Clamp and truncation |
| --- | --- | --- |
| Page names; hero / Spotlight title without title art | `display` | 1 line closed and tall, 2 open wide; tail truncation |
| Section titles | `title2` | 1 line; the rule after it takes what's left |
| Card titles | `title3` | 1 line + ellipsis (data truncates, verbs never) |
| Tile titles (poster) | `tileTitle` | 2 lines, space reserved, so a row keeps one height |
| Episode tile titles | `body` 600 (code white/60) | 1 line, the title gives way with an ellipsis |
| Meta lines | `meta` · white/60 + 13 pt icons, weight matched | 1 line; items 16 apart; the last item shrinks first |
| Chips, code chips | `caption` · 500 · tabular | 1 line, never truncated (min widths) |
| Button labels | `bodySm` · 500 (xs: `caption` · 500) | 1 line; the button hugs its label |
| Synopsis | `synopsis` · white/85 (white/80 open wide) | 3 lines + More; 5 at accessibility sizes |
| Spotlight hook line | `body` · white/80 | 1 line, tail truncation |
| Overline kickers | `overline` · white/60 or its accent | 1 line |
| Numbers that stack (counts, dates, codes, %) | any token + `.monospacedDigit()` (Inter `tnum`) | tabular digits, so a rolling count doesn't jitter |
| Sheet List rows | `body` (title) + `meta` white/60 (subtitle) | native rows; headers and footers stay system |
| History rows | the web's arbitrary sizes through `kitFont(_:size:lineHeight:)`: show `title3` at 20/28 (−0.005em) from 768, 16/24 on a phone; runtime 22/28, 15/24; code line `bodySm` 14/20, `meta` 13/18; day number `numeral` at 28/32, 22/26 | the show 1 line from 768, 2 on a phone; the code line's episode name, then a run's count, give way first |
| Overlay header title | `body` 600 at the web's `PanelSheet` 17/24, 20/28 open wide | 1 line |

- Line height: the web's, per token. Single lines sit in a frame of that height; wrapped text gets `.lineSpacing(lineHeight − font.lineHeight)` from one kit modifier.
- Tracking only where the web sets it (display, overline, numeralXL, the episode title open wide); Inter's opsz axis does the rest.
- Weights: 400, 500 (labels), 600 (titles), 700 (numerals, the episode title open wide); Jakarta 800 for display only. Never light. Minimum size 11 pt (overline).
- Icons beside text are sized to the text: 13–14 pt in meta, 16 in labels, 20–24 in circles, weight matched.
- Bold Text (`legibilityWeight == .bold`): every Inter weight steps up, 400→600, 500→600, 600→700, 700→800; Jakarta stays 800.
- Increase Contrast (`colorSchemeContrast == .increased`): white/60 text becomes white/80, white/80 becomes white.
- Accessibility sizes (`dynamicTypeSize.isAccessibilitySize`): clamps grow by 2 lines and side-by-side rows stack; no fixed heights around text.
- The decorative episode number (`watermark`, 120 / 200 pt, 7.5%) uses a fixed size and `accessibilityHidden(true)`.

**Copy:** "series", never "show", in every string; UK spelling (favourites, colour); US date order ("Fri Dec 4", "Dec 4, 2026", `DATE_ORDER`); sentence case for buttons, menus, context menus, titles and toasts ("Add to watchlist", not Apple's title case); English only, through String Catalogs; no jokes, taglines or sign-offs.

## Spacing and grid

From Guide · Spacing. One 4/8 scale, named by value (`Spacing.s*`); 2 and 6 only inside components.

| Step | Use |
| --- | --- |
| `s2` · 2 | Inside components only: season-line segment gap, meter steps |
| `s4` · 4 | Segment bars gap, chevron after text |
| `s6` · 6 | Inside components only: an icon to its text (web gap-1.5) |
| `s8` · 8 | Chip gap, capsule-to-capsule gap, lines in a card |
| `s12` · 12 | Row gap (closed, tall), hero circles gap |
| `s16` · 16 | Card padding, meta-item gap, row gap open wide, grid gutter |
| `s20` · 20 | Button padding (lg), card gaps |
| `s24` · 24 | Header to content; large card padding |
| `s32` · 32 | Page margin (every pose); hero block gaps |
| `s40` · 40 | Fold gutter (the 40 pt band) |
| `s48` · 48 | Section gap closed and tall |
| `s64` · 64 | Section gap open wide |

Semantic spacing (web → iOS; same as the web unless a reason is given):

| Name | Web | iOS | SwiftUI | Why it differs |
| --- | --- | --- | --- | --- |
| `page` | 32 every width | 32 every pose, inside the safe area | `Spacing.page` | — |
| `section` | 48 phone · 64 from 768 | 48 closed and tall · 64 open wide | `pose.sectionGap` | — |
| `headGap` | 24 | 24 | `Spacing.headGap` | — |
| `cardPad` | 16 (tickets 16 × 14) · 24 large cards | 16 · 24 | `Spacing.cardPad` / `cardPadLarge` | Ticket text 14 → 16 vertical: the 4/8 scale |
| `rowGap` (gutter) | 12 phone · 16 from 768 | 12 closed and tall · 16 open wide | `pose.gutter` | — |
| `chipGap` | 8 (5 on phones in the history grid) | 8 across · 14 down | `Spacing.s8` / 14 | History chips: 14 down so each 30 pt chip keeps a 44 pt target |
| `metaGap` | 16 | 16 | `Spacing.metaGap` | — |
| `iconGap` | 6 | 6 | `Spacing.iconGap` | — |
| `fold` | — | x 455–495 open wide · y 455–495 tall | `reservedRegions(kind: .division)` | Fixed controls stay out; scrolling content may cross |

| Pose | Grid | Rows | Bars |
| --- | --- | --- | --- |
| Closed 466 | margin 32 · content 336 · 2 columns, gutter 12 | posters 140 with 12 gaps (the web's phone row), 2 full + a peek | Vertical bar on the right (≈ 66, system) |
| Open tall 669 | margin 32 · 4 columns, gutter 16 | the web's ≥ 640 row: 3 + 45% peek, 12 gaps | Floating tab bar at the bottom |
| Open wide 951 | margin 32 · two panes split at the fold: 32–455 and 495–853, each 2 columns with a 16 gutter (4 in all: HIG Duo asks for an even count) | rows run on under the bar to the edge, the web's ≥ 768 row: 4 + 49% peek, 16 gaps | Vertical bar on the right |

- Rows: tile widths follow the web's `rowLayout` breakpoints measured on the row's own width, so a row looks the same at the same width.
- Even heights: side-by-side columns share one height (reserved title lines, `maxHeight: .infinity` in a `fixedSize` row); card rows reserve 2 title lines; buttons pinned to the bottom so they share one baseline.
- Nothing dangling: never a button or link under only one of two columns; give both, or move it to the section header. Never a card that straddles the fold band when its row is fixed.
- Handheld scaling: a valid reason to scale the web's desktop (≥ 768) sizes down where hand-held distance or the outer display needs it; the board lists it.
- Board values that lose: margins 20 closed, 28 open wide, 24 tall (Home, Show boards) → 32; closed content 368–382 wide → 336; open wide In progress lane 392 → the right pane, 358.

The pose comes from the window size (`Pose`): ≥ 768 pt or wider than tall is wide, ≥ 560 is tall, else closed. It is measured once at the app's root (`windowLayout()`) with the fold split (`leadingPane`, from `reservedRegions(kind: .division)`), and every screen and sheet reads it from its first frame: the root mounts its content only once the window is measured, never on a guessed closed pose corrected a frame later.

**One view tree across poses.** Pose is a layout parameter: a pose change re-lays out the same views, never swaps them. No `if pose` branch around a whole subtree and no `.id(pose)`; a view switches arrangement through a `Layout` (`FoldPanes`: side by side or stacked) or values (widths, columns, type sizes). State, scroll positions and loaded data survive folding; decode sizes are fixed per slot class, and only a poster asks for a smaller file closed (w500, not w780), drawn over by the open one without a fade on unfolding, so nothing blinks or reloads in sight. No view measures its own position to find the fold.

## Radii

| Token | pt | Use |
| --- | --- | --- |
| `r2` | 2 | Progress track and fill, segments, section rule |
| `r6` | 6 | Code chip "S04E08" |
| `r9` | 9 | Episode chip (history) |
| `r10` | 10 | Poster up to 160 wide |
| `r12` | 12 | Backdrop tile, still, ticket, poster over 160 wide |
| `r16` | 16 | Card (Up next, Get started, feature) |
| `capsule` | ∞ | Every button, pill, chip-cloud chip, segmented control |
| `sheet` | system | Sheet, inspector and anything touching a sheet or display edge: `ConcentricRectangle()` |

- Concentric: inner radius = outer radius − the inset between them, never below 4 (a still inside a 16 card with 8 inset gets 8).
- Edge: a shape within 16 pt of a sheet or display edge uses `ConcentricRectangle()` (the Duo's outer display has four different corners).
- Pills: every button, pill and chip-cloud chip is a capsule; only the history's episode chips (9) and code chips (6) are rounded rectangles, as on the web.

## Colour

From Guide · Colour and materials. Asset-catalog colours, dark only, app tint `.tint(.white)`; the web's token names. Contrast measured on the ground.

| Token | Value | Use | On ground |
| --- | --- | --- | --- |
| `ground` | #1c2223 | Page ground (Home, tab roots) | — |
| `showInk` (`seriesGround` in code, `Color(ink:)`) | the series' backdropColor from the API | Series page ground (100%); sheets from a series mixed from it as the web's dialogStyles (not the Remote); `ground` when it isn't a 6-digit hex | white/60 ≥ 4.5:1 (the API clamps it, `apps/api/src/lib/groundColor.ts`; the app corrects nothing) |
| `groundDeep` | #161b1c | Panels and chips set into the ground; face "+N" | — |
| `artShade` | rgb(12 15 16) | Shade under title art when the picture has no colour | — |
| `ink` | #171717 | Labels on white: the primary capsule, an on capsule | 17.9:1 on white |
| white | #fff | Titles, primary text, progress fill, selected tab | 16.1:1 |
| `w80` | white/80 | Body copy, synopsis, quiet labels, off circles | 10.8:1 |
| `w60` | white/60 | Meta lines, captions, unselected text | 6.7:1 (AA) |
| `w40` | white/40 | Locked controls (40%), placeholders; nothing else | 3.7:1 (non-text, disabled) |
| `w20` | white/20 | Disabled primary fill, pill outlines | — |
| `w14` | white/14 | Unlit segments and meter steps | — |
| `w12` | white/12 | Progress and season-line track | — |
| `w10` | white/10 | Code chip, count badge, picture rim | — |
| `w8` | white/8 | Tonal fill, section rule | — |
| `w5` | white/5 | Ticket and panel fill | — |
| `cyan` | #00ffff | Next up and progress you own | 12.9:1 |
| `pink` / `pinkLight` | #ff0080 / #ff4da6 | Upcoming and premieres; `pinkLight` for every pink text below 18 pt semibold (pink is 4.3:1, pink-light 5.3:1); the premiere count (20 semibold) and dots keep #ff0080 | 4.3 / 5.3:1 |
| `star` | #fde047 | The IMDb star only (★ 8.5) | 12.2:1 |
| taste levels | very low #e8857a · low #ff8f4a · medium #f2b95f · high #dfd05a · very high #b4da55 · super #8fdc5a | Taste meter lit steps and the level word only | 6.2–9.6:1 |
| `danger` | #ff8f8f | Delete account's dot and refusal line (Settings) | 7.4:1 |

- Cyan and pink are tiny accents only, a few per screen: no cyan or pink surface, bar or button larger than their listed uses. Cyan: the 8 pt lane dot before "In progress"; NEXT UP and its 6 pt dot on the Focus tile; the EyePill primary (2 pt edge + teal fill rgb(0 180 190 / .38), the one cyan control, ≤ 36 pt, one per screen); the next episode chip's 1.5 pt inner ring; the season line's next segment at 55%; the season row "next" bar at 60%; the Continue row (tint 5%, rim 20%, CONTINUE overline); the finale ticket (stub 5% and its words); the binge ladder's 14 pt finale ring; Your circle's "watching now" word; the copy-done tick and welcome toast check; profile, Stats and Up next counts and pills as the Colour guide lists. Pink: the premiere ticket (stub 7%, 8 pt Tonight dot, the count); premiere words ("Season 3 premiere", "Next E06 Sun"); the upcoming tile's date line (13 semibold, pink-light); the season line's not-aired outline at 45%; the countdown's 10 pt marker dot; a calendar premiere's dot and the no-date tile's code; profile and Stats "behind"/"down" marks; a person's upcoming credit.
- On glass: white 14.4, white/80 9.7, white/60 6.2 over the ground; over bright art the glass's own tint keeps labels ≥ 4.5 (fall back to the art shade).
- Colour is never alone: every accent sits beside words or a shape.

### Materials

| Surface | Look | SwiftUI |
| --- | --- | --- |
| Floating controls: the side bar and tab bar (system), sheet toolbars, Back, the hero's circles over the art, floating pills/tooltips (`EyePill`, `SeasonLine` preview, `PlaceDetail` `"Set in …"`) | Liquid Glass, regular (with tint on `EyePill`) | `.glassEffect(.regular.interactive(), in: .circle)` / `.glassEffect(.regular.tint(...).interactive(), in: .capsule)` / `.buttonStyle(.glassCircle)`; neighbours in one `GlassEffectContainer` |
| `page` | the series' ink (or the ground) | `.background(ink.ignoresSafeArea())` |
| `panel`: series sheets at partial height (Cast, Synopsis), Closed Duo bottom cards, Open Wide `SeriesWidePanels`, Settings | Liquid Glass (`.glassEffect(.regular, ...)` via `CardLiquidGlassFill()` on Closed Duo `ClosedBottomCard` and `PanelMaterialFill()` on Open Wide `SeriesWidePanels`; native system sheet glass on `.sheet`) | default sheet background (no `.presentationBackground` on `.sheet`); `CardLiquidGlassFill()` on `ClosedBottomCard`; `PanelMaterialFill()` on `SeriesWidePanels`; text in `.white` / `.primary` |
| `remote`: the Remote | white, the web's `remote-surface` and its rk steps | `.presentationBackground(.white)`, `.environment(\.colorScheme, .light)` inside |
| `editor`: Watch history | the web's solid ink mix: page 97% + white | `.background(ink.mix(with: .white, by: 0.03))` |
| `editor`: Episode | open wide: the web's full-bleed still under the web's two dims (ink 60% + black) on ink 95% + white; closed & held tall: the web's 300 pt top still band + 180 pt `PHONE_FADE` (plus gentle 84 pt top scrim behind toolbar glass) into solid ink 70% + black | `EpisodeBackdrop` (`EpisodeView.tsx` desktop & phone layers) |
| Standard material: small dark-tinted pills in content over art (`WatchedBadge`, compact `EyePill`) | translucent blur + web tint | `.background(.ultraThinMaterial)` / `PanelGlass` (no `accessibilityReduceTransparency` opaque fallbacks) |
| Web hero card frosted glass: `UpNextCard`'s episode bar (`BAR_GLASS`, `white/3`), `"Last watched"` / `"Nothing in progress"` pill (`GlassPill`, `white/6`), and Home's `In progress` lane (`HOME_LANE`) | the aligned `rgb(22, 27, 29)`-shaded card backdrop (`CardBackdrop`) blurred `12 pt` with clear edges over the shade ink, baked once per picture and card size off the main thread and drawn as an image (`CardGlass`, `GlassBake`; never a live `blur`, which re-runs on every scroll frame), aligned via an inner `barGlassSpace` inside `NavigationLink` for bars, + top sheen & `0.75 pt` top-lit specular highlight (`WebGlass`), matching web exact (owner, 9 Dec: never `.glassEffect(.regular)` or unshaded `.ambient` on `UpNextCard`) | `WebBackdropGlass` / `WebGlassChrome` (`Kit/WebGlass.swift`); held to the old live blur per pose by `GlassBakeSnapshotTests` |
| Frosted panel: the web's `PANEL_GLASS` (white/9 over a 14 px blur) in the content layer: the Seen-before card, the cast's "+N" circle (owner, 7 Dec: "no glass effect, looks off"; "same frosted glass as on web") | the aligned `HeroShade` on its ink blurred 14 pt under white/9, baked once per picture, hero size and window shape (`HeroGlass`, `GlassBake`), never blurred live (zero UIKit grey tinting, zero Liquid Glass bubble rims; falls back to `.ultraThinMaterial` outside a hero). The card adds the web's drop shadow (0 14 34 −12, black/55) and a 1 pt white/10 ring, both outside its shape | `.panelGlass(in:)` (Kit/PanelGlass.swift); the card's edge `PromptCardEdge` |
| Plain fills: cards, tickets, chips, ghosts | tonal white/8 · ticket white/5 · card black/22 · ghost white/5 (`Ghost`, the one ghost fill), no blur | `.background(…)` |
| Buttons inside content | white/8 fill + white/16 hairline | `.buttonStyle(.bordered)` |

Never clear glass or opaque `accessibilityReduceTransparency` fallbacks (owner, 8 Dec: design craft and Liquid Glass always win over Reduce Transparency downgrades — never strip `.glassEffect`, translucent blurs, or glass rims for `accessibilityReduceTransparency`); keep interactive Liquid Glass on floating chrome (`GlassCircle`, `ToastOverlay`, `CardLiquidGlassFill`, `PanelMaterialFill`, `EyePill`, `SeasonLine` tooltip, `PlaceDetail` chip) and keep the web's frosted `PanelGlass` (`SeenBeforePrompt`, cast `+N`) and `WebGlass` (`UpNextCard`, `GlassPill`, `InProgressLane`) untouched by UIKit/Liquid Glass grey tinting.

## Icons

New icons come from the app's own glyph set (`Assets.xcassets/Glyphs`, the web's line icons): the owner cancelled the move to SF Symbols on 9 Dec, so no icon is swapped either way, and the SF Symbols already beside text and in the toolbars stay as they are (no restyle). Earlier rule, kept for those: SF Symbols beside text and in the toolbars (owner, 6 Dec, as the Guide boards draw them); the tab bar keeps the boards' line glyphs (below). Beside text they take the text's weight and scale with Dynamic Type (`Label`, or `Image(systemName:)` in the text's font); outline by default, `.fill` for an on state. Icon-only buttons keep a title for VoiceOver. The web's line icons (`Glyph`, generated into the asset catalog by `apps/web/scripts/generate-icons.mjs`) stay only where no SF Symbol says the same thing.

| Web icon | iOS | Where |
| --- | --- | --- |
| calendar | `calendar` | Meta items: the year, a date, Premieres (13 pt) |
| season | `square.stack.3d.up` | Meta items: seasons, episode count (13 pt) |
| tag | `tag` | Meta items: genres (13 pt) |
| star | `star.fill` | The IMDb rating (fitted to the web star's 22 pt box, 24 open wide; `star` colour) |
| clock | `clock` | Season facts: a time |
| user | `person` | A role |
| eye · heart · bookmark | `eye` · `heart` · `bookmark` (`.fill` when on) | Hero circles, EyePill, the Remote's keys |
| history | `clock.arrow.circlepath` | Edit watch history |
| plus | `plus` | Watchlist |
| more | `ellipsis` | ⋯, the Remote |
| share | `square.and.arrow.up` | Share |
| home · layout-grid · library | the web's line glyphs (`Glyph`, 22 pt, template) | Tabs: the boards' own icons, the one exception to SF Symbols (owner, 6 Dec); outline in both states, the system's white-on-lighter pill marks the selected tab; icons only in the side bar, icon + label in the floating bar held tall |
| settings | `gearshape` | Settings |
| filter · select · done | `Glyph.filter22` (the set's `filter.svg`: three lines, shortening; iOS only for now) · `Glyph.complete22` (check-circle) · `Glyph.check22` | The Library shelves' toolbar (`LibraryShelfToolbar`): Filter and Select as plain `.topBarTrailing` items, Done its own `.confirmationAction` item in select mode; each with its label, all `.high` priority; icons only from `Glyph` (owner, 9 Dec; audit 10 Dec: no one-item ⋯) |
| library | `books.vertical` | Library |
| trending | `chart.line.uptrend.xyaxis` | The Spotlight's rank pill |
| variant-dice | `dice` | Roll again |
| variant-burst | `sparkles` | Hidden gems |
| external | `arrow.up.right` | Links that leave the app (13 pt) |
| chevron-down | `chevron.down` | Show all episodes, disclosures (15 pt) |
| swap | `arrow.left.arrow.right` | Home's versus (16; labels 14 and chips 13 size by their text style) |
| shuffle | `shuffle` | Home's shuffle (16) |
| link | `link` | Links (16) |
| chevron right · left · up | `chevron.right` · `chevron.left` · `chevron.up` | Home's steppers (16; up has no web drawing: `GlyphIcon(systemName:size:)`) |
| arrow-right | `arrow.right` | Home's "go" rows (16) |
| tv | `tv` | Home's TV (16) |
| pin | `mappin` | Home's pin (16) |
| info | `info.circle` | Did you know (14, subheadline) |
| variant-film-strip | `film` | One season in stills (14, subheadline) |
| variant-hourglass | `hourglass` | Binge calculator (14, subheadline) |
| refresh | `arrow.clockwise` | Binge's "Another series" circle (18) |
| chevrons | `chevron.right` (text links, 11 semibold) · `chevron.up.chevron.down` (season menu) | |
| binge · skipped | `Glyph` | Season facts: no SF Symbol says "binge day" or "skipped", so the web's two marks stay; nothing else uses `Glyph` |

## Buttons and controls

From Guide · Buttons and controls. One height per size; a size never stretches to fit a label.

| Size | Height | Padding (icon side) | Label | Icon | Hit area | Used by |
| --- | --- | --- | --- | --- | --- | --- |
| lg | 44 | 20 (16) | `bodySm` 14 medium | 20 | 44 | Primary, glass (floating) and bordered (content) capsules |
| md | 40 | 16 (14) | `bodySm` 14 medium | 16 | 44 (2 above and below) | Card buttons (bordered); toolbar capsules (glass) |
| sm | 36 | 14 (12) | `bodySm` 14 medium | 16 · chevron 12 | 44 | Bordered capsule in section headers |
| xs | 32 | 14 (10) | `caption` 12 medium | 16 | 44 | EyePill on a tile |
| c48 · c32 | 48 · 32 | — | — (title for VoiceOver) | 22/24 · 16 | 48 · 44 | Hero circles (all poses, matching 48 pt iOS 27 Back button) & sheet toolbars · tile ⋯ |
| filled | 34 | 4 | `meta` 13 medium | — | 44 | The Seen-before answers |

| Kit name | Sizes | SwiftUI | Where |
| --- | --- | --- | --- |
| `PrimaryCapsule` (white, ink label) | lg 44 · md 40 | custom `ButtonStyle`: `Capsule().fill(.white)`, label `ink` | One per screen at most; never destructive |
| `GlassCapsule` | lg 44 · md 40 | `.buttonStyle(.glass)` + kit label font and height | Floating only: over the hero art, in bars and sheet toolbars |
| `FilledCapsule` | 34 (hit 44) | `.buttonStyle(.filledCapsule)` (Kit/FilledCapsule.swift): white/14, no hairline, `meta` 500 label centred in its column, 4 in; pressed white/24 at 0.96, disabled 30% | The Seen-before answers, in equal columns (`EqualColumns`) |
| `BorderedCapsule` | lg 48 · md/sm 44 · xs 32 (hit 44) | `.buttonStyle(BorderedCapsule(size:))` (Kit/BorderedCapsule.swift), matching web's `pill-outline` (`controls.css`) and Continue watching's "Your profile" capsule: `white/5` rest fill, `white/11` active (`On watchlist`), `white/14` pressed at 0.96, `1 pt` `white/18` border (`white/30` active), `white/85` label (`white` active), `body` 16 medium (`lg`, 20 pt icon, 10 gap) / `bodySm` 14 medium (`md`/`sm`, 16 pt icon, 8 gap); disabled 30%. `WatchlistCapsule` reserves the `138 pt` `"On watchlist"` box so `+ Watchlist` never shifts on toggle | Inside content, the one bordered-capsule style app-wide: Continue watching "Your profile", section-header actions (`Calendar`), ticket Watchlist, card buttons (`Open {series}`, `Roll again`, `Another pair`), What's on's `All on {network}` (arrow, to the network's landing, beside Open; stacked when the pair doesn't fit), `Try again` |
| `GlassCircle` | hero c48 across all Duo poses (matching the 48 pt iOS 27 Back button): 8 apart with 22 pt glyphs closed, 12 apart with 24 pt glyphs open tall & wide; c44 sheet & modal toolbars · c32 tiles (hit 44) | `.buttonStyle(.glassCircle(d))` (Kit/GlassCircle.swift): Liquid Glass in the circle (`.glassEffect(.regular.interactive(), in: .circle)` when enabled, `.glassEffect(.regular, in: .circle)` when disabled), a 44 pt target that takes its room or reaches into the gaps. Its symbol is fitted to the web glyph's drawn box (`GlyphIcon(glyph:fitting:)`, `Glyph.drawn(at:)`), never sized by point size: a symbol draws larger than its point size, the eye at 24 about 32 wide | Floating: the hero's eye, heart, bookmark beside the ★ rating (`26/28 pt` star, `24/28 pt` score, `15/16 pt` `/ 10`, `13 pt` votes); sheet toolbars; the toy's arrows; compact watched `EyePill` (`c40`). Off = outline icon (white/75 on the hero, the web's; white/80 elsewhere), on = filled icon + 2 pt white ring. Until a signed-in viewer's state is known, the hero's three are flat 48 pt `Ghost(Circle())`s, never stateless glass. Signed-in Whole-series Eye adds long-press shortcut (`Mark whole series · I don’t remember when`, `Edit watch history`) |
| Sheet toolbar circle | 44 (matching system Back circle) | the kit's glass circle in its own `ToolbarItem`, `.sharedBackgroundVisibility(.hidden)` | Close, ‹ ›: see Sheets |
| `EyePill` | primary 36 (44 open wide: 14/20, padding 16 / 20) · tile 32 · compact 40 circle / 32 pill (hit 44) | `.glassEffect(.regular.tint(…).interactive(), in: .capsule)` on primary & tile pills; `.buttonStyle(.glassCircle(40, roomy: false))` on compact watched circle | Mark watched; the date once watched (skipped: white/60); locked 40% |
| `TextLink` | line 20 (hit 44) | `Button` `.plain` + `Label` with a trailing chevron.right 11 pt semibold; 14 medium white/80, white pressed | "See full history ›" |
| Segmented | system 32; 2–5 equal segments | `Picker(…).pickerStyle(.segmented)` | History modes, binge Nights. Labels never truncate: too long at equal widths → full width; still too long → `Menu` |
| `MenuButton` | line 24 (hit 44) | `Button` (`title3` label + `chevron.up.chevron.down` 14 pt white/60) opening `SeasonPanel`: `.popover` open wide, measured `.sheet` + `SheetClose` held tall, `ClosedBottomCard(.fit)` + `CardLiquidGlassFill()` closed | "Season 4 ⌃⌄"; pinned "Continue · S03E05" / "Start · S01E01", search past 12 regular seasons, pink/watched states, and 3 pt mini segment bars |
| `FoldPill` | 44 in a 56 row (hit 44) | custom `ButtonStyle`: a 1 pt dashed white/22 capsule (`strokeBorder` with a dash pattern), `bodySm` medium white/80, chevron.down 15 pt 8 after, turning once open; 20 in; pressed white/6 + 0.96 | The wall's "Show all 10 episodes" / "Show fewer" (the web's `FOLD_PILL`) |
| `PageControl` | system 26 | `UIPageControl` + `UIPageControlTimerProgress`, wrapped once | Spotlight, Did you know; auto-advance pauses on touch, with VoiceOver and with Reduce Motion (paused = full pill) |
| Toggle | system 28 | `Toggle(…)` in a List row only, `.tint(.white.opacity(0.5))`; outside a list a bordered capsule or glass circle with an on state | Wait for the full season; Stopped |
| Stepper | system | `Stepper(…, in:)` | Available; no current screen needs one |

| State | Rule |
| --- | --- |
| Pressed | every custom style scales to 0.96 (primary white/88; bordered white/14); glass uses the system's interactive glass; disabled never scales; Reduce Motion: no scale, only the fill |
| Disabled | 30% (primary: white/20 fill, label white/60) |
| Loading | a `ProgressView` takes the icon slot, the label stays (or becomes the in-progress verb, "Marking 6 episodes"), the button dims to 50% and ignores taps |
| On | bordered capsule: white/14 fill, the filled icon and its on label ("On watchlist"), width held for the longer label (the web's ToggleSizers); circle: filled icon + 2 pt white ring. Only the primary is ever white |

- Labels never overflow: capsules hug their label (no fixed widths), minimum width = height, one line, never truncated. A row of capsules that doesn't fit stacks through `ViewThatFits`, full width, same order.
- 44 pt targets: anything under 44 gets `.frame(minWidth: 44, minHeight: 44).contentShape(.rect)`; neighbours keep 44 between centres.
- Every icon-only button keeps its title for VoiceOver and the Duo's overflow menu.
- Glass or bordered: glass only on the floating layer (bars, sheet toolbars, Back, the hero's circles, the EyePill over art); everything inside content is bordered, except the Seen-before card's filled answers, as the web's.

## Components

From Guide · Components (each drawn at 100% from kit.css): the web's components, same look; only touch, 44 pt targets and native materials change. Custom only where nothing native exists.

| Component | Spec | Native API |
| --- | --- | --- |
| Pill rail | 32 tall pills (44 targets), `meta` 500, white/6, the chosen under one gliding white fill; scrolled to the chosen; edge to edge from the page margin; optional glyph and count. The Library's shelf chips, Discover's lenses and a landing's switch | `PillRail`, `glidingPillFill` |
| Discover tile | 12 round, 1 pt white/10 rim; backdrop (saturation 0.8, black/45, the board's fade), deck (three posters fanned) or calm (the lens's mark); name in title2 (lead) or title3, its line in caption white/80; a network's name is its wordmark in white | `DiscoverTile` |
| Numbered poster | the shared poster tile with its place as an outlined Inter 800 numeral behind its left edge | `RankedPoster` via `PosterRow.Item.rank` |
| Card surface | the web's `CARD_SURFACE`: r16, white/4, 1 pt white/6 inner edge | `.cardSurface()` |
| Progress line | 4 pt track white/12, white fill; the `meta` text line ends in chevron.right 11 pt right after the text; the tap opens Watch history; 44 pt tall target | `Button(action:) { ProgressLine(…) }`, kit plain style |
| Segment bars (In progress) | 6 pt tall, gap 4, white / white/14; up to 30 segments, then one continuous bar | `HStack(spacing: 4) { ForEach … Capsule() }` |
| Season line | 4 pt per episode in a 36 pt row, gap 2; watched white · no date white/45 · skipped white/5 · next cyan/55 · not aired 1 pt pink outline at 45%; tap toggles, drag paints a run, long press previews | custom: `Canvas` + `DragGesture` |
| Episode chips | 30 tall, r9, `caption` 500 tabular, min 44 wide; states: not watched, watched, don't remember when, next up (1.5 pt cyan inner ring), skipped, not aired, in a painted run; 8 across, 14 down so each keeps a 44 target | `LazyVGrid(columns: [.adaptive(minimum: 44)], spacing: 14)` |
| Keyword chips | 32 tall, white/3.5, 1 pt white/5 rim, capsule; hit 44 (rows 12 apart). A chip that opens a landing (a series' keyword of a theme's set, a landing's theme) is white, a plain one white/60, as the web's `ChipCloud` | `KeywordChips`: `NavigationLink` / `Button` in `InlineLinkStyle` |
| Inline link | words that open a landing look as the words around them (the web's links at rest): the hero's genres, Information's country, spoken languages and network (its wordmark), each its own button with its name for VoiceOver; pressed 60%; the target reaches into the room around to 44 | `LinkedWords` + `InlineLinkStyle` (Kit/InlineLink.swift), `NavigationLink(value: DiscoverRoute)` |
| Code chip, count | code: 22 tall, r6, white/10, min 54 wide, `caption` 500 tabular; count: a 22 pt circle | `Text(code).monospacedDigit()` |
| Rank pill, Last watched pill | rank: 24 tall, 1 pt white/20; Last watched: 32 tall on the standard material (content layer) | `.background(.ultraThinMaterial, in: .capsule)` |
| Meta items | `meta` 13/20 white/60, 13 pt icons weight matched, gap 6, items 16 apart (12 in the phone hero `HeroMetaRow`, matching web `gap-3`); tight hero rows shorten comma-separated genres by whole genre names first, then drop whole trailing facts so no item is cut to a stub | `HStack` / `HeroMetaRow` / `MetaRow` |
| IMDb rating | the web's `ImdbRating`: closed and held tall the star in a 22 pt box, 10 before the value 20 semibold on a 20 line (at least 60 wide), "/ 10" 14 white/60 4 after it, the votes 12 white/60 2 under it; open wide (768, the web's md) a 24 box and 24 on a 22 line (at least 65). With an IMDb link and no rating yet, draws the web's unrated badge (outline `star` white/40, `– / 10`, "No rating"); links to IMDb when a URL is present | custom (`IMDbRating`), the star a fitted `star.fill` / `star` |
| Taste meter | 6 steps 4 wide, 7–13 tall, gap 2; lit = the level colour; the word in the level colour | custom `HStack(spacing: 2, alignment: .bottom)` |
| Confidence meter | 3 steps 3 wide, 5 / 7 / 9 tall, gap 1.5, current colour at 100% / 14% | custom |
| Poster tile | 2:3, r10 (r12 over 160 wide), 1 pt white/10 rim, deep shadow; `tileTitle` 2 lines reserved + `meta` | `Picture(_, .poster, title:)` + `.matchedTransitionSource(id:in:)` |
| Backdrop tile, still | 16:9, r12 | `Picture(_, .tile)`, `Picture(_, .still, standIn:)` |
| Seen-before prompt | the web's `PromptCard`: frosted panel (`PanelGlass`), r16, the web's shadow and ring outside it. Closed and held tall (and open wide at `.xxLarge`+ text): two-row phone layout, 16 in (14 on top), question `bodySm` semibold (series name cut before "Seen" or "before?"), Not now `bodySm` 500 white/60 beside it, and three equal-column filled capsules 6 apart below (stacked at large text). Open wide (`kitWide`, up to `.xLarge` text): web's single-row card up to 730 pt wide (12 top/bottom, 20 leading, 12 trailing), question `bodySm` medium, three hug-content `bodySm` filled capsules 8 apart, Not now trailing. Signed out every answer asks to sign in; Not now hides it for that series on this device (`rememberPromptAnswer`) | custom; `@AppStorage` for the dismissals |
| Progress line, signed out | the web's `SlidingProgressTrack` with nothing watched: 4 pt white/12 track, the aired share at white/30 (the track's own 4 pt), a 2 × 12 pt white/70 tick at the aired share while a season airs, edges on whole pixels; the series' size facts in `meta` white/60 and the chevron; laid out by its own width as the web's `ProgressLineLayout`: from 448 pt (held tall, and open wide at 730 pt matching the Seen-before card) one row, the track taking what the facts leave (at least 80), the facts 16 after it; narrower (closed) the track over the facts, 8 apart; one 44 pt button that asks to sign in | custom (`ProgressLineLayout`) |
| Episode tile | still r12 meeting the tile's top (tile white/5, r12), EyePill bottom-left 20 in, 16 up; 16 in, 8 apart: code + title on one line (`body` 600, code white/60), overview `bodySm` white/80 2 lines, date and length; the watermark number (120 closed and tall, 200 open wide, 7.5%, cut by the edge, hidden from VoiceOver); a tap opens the episode sheet zooming from the still. Upcoming: still at the web's brightness 45% / grayscale 60%, the pink countdown (13 semibold on an 18 line), no EyePill. Equal horizontal & vertical `RowGrid` gaps (`12` closed, `16` held tall, `24` open wide) | custom tile + `EyePill` |
| Episode wall | the web's grid in row flow, never backfilled: closed one column, each tile its own height; held tall two to a row; open wide Focus 2 × 2 on the left display (its still taking the free height) with two tiles beside it, then a tile a display. Tiles in a row share its height; rows the pose's gutter apart; the FoldPill in its 56 row | `HStack` / `FoldPanes` + `.fixedSize(horizontal: false, vertical: true)` |
| Lower band | Storyline (box `body` white/80 on white/3.5, r12, 16 in, as tall as its text), keywords and Information on the page colour under black/10 (the web's `LOWER_BAND`), edge to edge under the bar and on past the foot; `pose.sectionGap` (48/64 pt) above the band, 40/48 pt inside at the top; headers 16 to content closed and tall, 24 open wide; Information mirrors web's `Information.tsx` (`bodySm` white/60 labels over `bodySm` white values, `24 pt` item gap, `96 × 32` network wordmark): 1 column closed, 2 columns open tall (`32 pt` gap), 3 columns open wide (`40 pt` gap: Col 1 Original title/Status/Next season/Type/Aired, Col 2 Country/Languages/Episodes, Col 3 Network/Links) | `.background` |
| `Picture` | The one picture view. Sized on TMDB's ladder for its slot (`TMDBImage`, the web's `tmdbImageLoader.ts`) and decoded at the slot's fixed size (`DecodeSlot`: poster 188, still 400, card 640, thumb 96, hero 1280, ambient 300 px, logo 320, face 72, icon 48 pt), never at the live frame. Closed, a poster asks for the file its 140 pt row needs (w500); the open one replaces it on unfolding with no fade, the closed one staying drawn until it arrives; every other slot asks for one file in every pose. Per kind, the frame while it loads → the fallback for a missing or failed picture: `poster` white/5 → `ArtPlaceholder` with the title (`PosterArt.tsx`); `tile` white/5 → that frame (`BackdropTile.tsx`); `still` black → the stand-in (the series' backdrop, when the caller passes it) → `ArtPlaceholder` without a title (`Still.tsx`); `hero`, `ambient` nothing → nothing, so the colour and tints show (`HeroArt.tsx`); `logo` nothing → nothing (use `TitleArt`); `face` a white/10 circle → a white/10 circle (`Face.tsx`, `Cast.tsx`). `onLoad(size)` gives the decoded pixel size, `onFailure` says the fallback is showing | `RemoteImage` (Kingfisher, in the Artwork package) |
| `ArtPlaceholder` | 165° gradient #2b3335 → #1a1f20 at 70%, a dashed 1 pt white/14 outline 8 in (radius: the frame's − 8, at least 2), the title `body` 600 white, 3 lines, 20 in | custom |
| `TitleArt` | The logo in its held box, bottom-left; without one, or when it fails, the title in the variant's type in the same box: `tile` `title3`, `card` `title2` (2 lines, the web's 0 2 12 black/45 shadow), `hero` `display` (the place's lines, shrinks to 40% before it cuts). The place gives the box and its heading trait (`TitleArt.tsx`, `titleArtSpec.ts`) | custom |
| `LogoMark` | A provider or network mark, fitted; the place gives the fallback, a network's is its name (`ServiceIcon.tsx`, `NetworkWordmark.tsx`, `Information.tsx`); a `size` boxes the art only, so a name written in its place keeps its own width | custom |
| Ghost | A shape in the web's `GHOST_LOOK` (`RowGhosts.tsx`): loading white/5; retrying a dashed white/14 edge on white/6; failed the dashed edge alone. The block pulses, never the shape | `Ghost(shape:look:)` + `ghostPulse(look.pulses)` |
| Focus tile | still, cyan `EyePill` primary, NEXT UP `overline` cyan + 6 pt dot, `title3`; one per screen | custom |
| Section header | `title2`, then a 2 pt rule white/8 taking what's left, then the action as a bordered capsule (sm 44); 44 tall; `title2` grows open wide | `HStack(spacing: 16) { title; Capsule().fill(.white.opacity(0.08)).frame(height: 2); action }` |
| Ticket | 78 pt stub, min 84 tall, r12, white/5; notches 14; premiere stub pink/7, finale stub cyan/5; text inset 16 | custom: `Grid` + notch mask |
| Cast faces | open wide 56 pt faces, 2 pt white ring, 6 pt overlap, "+N" in a same-size circle at 13 pt, as many as fit (never wrapping), under "Created by" in the hero column; closed and tall a six-slot stack at 48 pt. Tap opens Cast & crew; long press opens a context menu with the person's preview (Open person, See full cast) | `HStack(spacing: -6)` + `.contextMenu(menuItems:preview:)` |
| Date panel | the web picker's content inline in its host (the episode sheet's record row, the history editor's season card), never a sheet over a sheet; quick answers (Just now, Yesterday, Last weekend, On release day, I don't remember, Skipped), then our own month grid at the web's sizes: month 14 semibold, weekdays 12 from Monday, days 14 tabular in 36–38 pt cells on 44 pt slots; open wide in the editor: answers left, calendar right, the fold band as the gap. A tap applies; Undo in the toast; no Done | DisclosureGroup-style expansion + `Grid` (7 columns, 44 pt rows), not `UICalendarView` |
| Toast | the web's (Sonner-like): a mark's words and Undo are the server's answer (`SeriesMarkResult`, worded by the web's `lib/marking/copy.ts` from the button, `via`), shown once the write answers; the app words only errors and refused presses: Undo and "Mark the N before too" (two actions take a second line), errors with Try again or the bare warning symbol; 6 s, held while touched, swipe away (VoiceOver gets a Dismiss action and keeps it until it moves on); one at a time, replaced not stacked. A glass capsule (floating layer) at the bottom of the content area, clear of the bar and the fold (`reservedRegions`): closed 16 in from the left, clear of the side bar, 24 up; open wide centred on the right half, clear of the band and the side bar, 24 up (also over an inspector); held tall centred, 12 above the floating tab bar, following it down when it minimises | custom overlay view + `.safeAreaInset(edge: .bottom)` |
| Context menu | Role-based native `.contextMenu` with `.contentShape(.contextMenuPreview, tileShape)` matching the exact corner radius (`SeriesMenuContext`, `EpisodeContextMenu`, `CastFacePreview`, Hero Whole-Series Eye): **Continue Watching** (`Mark SxxExx watched`, `Open Remote`, `Edit watch history`, Favourites, Wait to binge, Snooze, destructive `Stop watching`, Share; signed-in only), **This Week for You** (`Mark next watched` if aired, `Edit watch history`, Watchlist if not started, Wait to binge, Share; signed-in only), **Discovery & Search Series** (Watchlist if not started, Favourite, Mark whole series / next watched, `Edit watch history` if started, Share; signed out: `Share series` + `Sign in to track`), **Premieres** (Watchlist, Favourite, Share; signed out: `Share series` + `Sign in to track`), **Aired Episode Tiles** (`FocusTile`, `EpisodeTileView`, `CompactRow`: Unwatched → `Mark watched`, `Mark up to SxxExx`, `Add a date…`, `Skip episode`; Watched → destructive `Unmark`, `Change date…`, `Skip episode`, `See full history`; Skipped → `Mark watched`, `Unskip`; unaired/signed-out: none), **Cast & Guest Faces** (`CastFacePreview` portrait + name + role + `Open cast & crew`). Zero `.contextMenu` on `SpotlightCarousel`, `PickOneCard`/`PickDeck`, Feature/Toy cards, `SeasonLine`, `ChipPaintGrid`, `RemoteKeys`, Toolbars, or Tab Bar | `seriesContextMenu(for:context:in:)`, `episodeContextMenu(_:)`, `castFacePreview(_:onOpenCredits:)` |
| Remote keys | the web's keys on the white `remote-surface`, at its sheet sizes, Inter, 44 pt minimum. BigKey 104 tall, r12, still 144 × 80 r6 (1 pt black/10 rim), label 14/500 rk-text, meta 13 rk-meta tabular; states default, pending (veil white/55 + ring), no still (empty box, icon rk-w40), disabled with its reason. KeyButton 104 tall, padding 8 across, 22 top, 12 bottom, gap 4, icon 20, caption 12/16 500 balanced ≤ 2 lines, meta caption rk-meta; rk-w80 at rest, checked or latched rk-text with the filled icon (the key keeps its fill), disabled rk-w40 on a transparent key, pending: the ring replaces the icon. WideKey min 80 tall, padding 32 across, 14 top, 12 bottom. KeyRow: equal widths, gap 8. Section head: rk-line rule on top, padding 4 across, 8 top, overline rk-w64, icon 13, gap 6, a caption note at the end. Pending ring 20, stroke 1.5. Key press: the web's 1 pt press-down (edge 2 → 1 pt). Letter chips only with a hardware keyboard (`.keyboardShortcut`) | custom `ButtonStyle` / `ToggleStyle` (`kitKey`) |
| Empty | the web's words | `ContentUnavailableView` |
| Confirm | attached to its control; the destructive action with `role: .destructive` ("Unmark season", "Unmark all", "Stop this series") + Cancel; sentence case | `confirmationDialog` |

The Remote's `remote-surface` steps (each mixed from the ground and white, whatever the page colour):

| Step | iOS | Use and contrast |
| --- | --- | --- |
| rk-text | #1c2223 | Labels, icons when latched; 14:1 on a key |
| rk-key | #f1f2f2 | Key fill |
| rk-key-hover | #e8e9e9 | The pressed fill |
| rk-edge | #1c2223 at 14% | Key bottom edge (2 pt, 1 pt pressed) |
| rk-line | #1c2223 at 7% | Key hairline, section rule, disabled key outline |
| rk-mark | #898c8d | Focus / keyboard marker ring, 3.4:1 on white |
| rk-w80 | #494e4f | Key icon and caption at rest; 6.9:1 on a key |
| rk-meta | #5c6061 | Meta lines; 5.2:1 on a key |
| rk-w64 | #6e7272 | Section heads, chip text; 4.9:1 on white only |
| rk-w40 | #a4a7a7 | Disabled text only (2.4:1) |
| surface | #ffffff | `.presentationBackground(.white)`; inside, `.environment(\.colorScheme, .light)` so the grabber, title and Close draw dark on white |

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

The side tint's strength follows the window's shape: 0 when it's as tall as wide or taller (closed, open tall: the web's phone recipe, as production draws it at those widths), 1 from 4:3 landscape, linear between (`HeroShadeRecipe.sideStrength`), so it grows as the Duo turns wide with no step. The window, not the hero box: the Spotlight's box is wider than tall even held tall, and a full side tint there washed the art (owner, 7 Dec). The ambient is TMDB's 300 px backdrop.

No mask draws it (a mask renders the art offscreen on every frame): the sharp art is drawn bare and the ambient laid over it again through an alpha baked into a copy of its 300 px bitmap (`HeroVeil`, `HeroShadeRecipe.veilAlpha`), with the ink at `g·(1−m)` over that; it composes to the masked picture, held to it per pose by `HeroShadeSnapshotTests`. The sharp art never shows without that copy: until it is made, the ground's ink covers art and glow and fades off with the pictures' 600 ms fade (none under Reduce Motion), and the ambient is drawn only with its copy; the Spotlight makes every slide's copy after its first paint, neighbours first (`HeroShadeSeamTests`). On Home's Spotlight only the ink gradients read the live ground colour (`HeroInkLayer`), so a drag never re-runs the pictures.

### Sheets

| Sheet | Presentation | Header |
| --- | --- | --- |
From Guide · Chrome.

| Sheet | Presentation | Header | Content |
| --- | --- | --- | --- |
| Remote | closed: bar-clearing white rounded-34 bottom card (`ClosedBottomCard`, 8 pt above the bottom bezel) hugging its keys so it never covers the vertical bar; held tall: `.sheet` with one measured detent (`.presentationDetents([.height(h)])`, no larger detent), grabber; open wide: anchored 336 pt floating white card (`RemotePopoverOverlay`, `r16`, 8 in, compact `popover` density: 88 pt keys, 112 × 63 still, `r8` corners) springing/morphing directly out of and back into the bar's `⋯` button, tap outside or `⋯` closes | closed and held tall: series title inline, leading Close; open wide card has none | the web's keys (custom) in exact sRGB `rk-*` steps, `12/16` Inter 500 `rk-text` keycaps under `rk-w80` 20 pt icons; live Next up, Edit watch history, Favourites, Watchlist, Wait to binge, Snooze, Stopped watching when signed in |
| Watch history | closed: bar-clearing rounded-34 bottom card (`ClosedBottomCard`, `.expandable`, Liquid Glass at medium height crossfading to solid tinted ink on drag/scroll, vertical tab bar unobstructed); held tall: `.sheet` (`[.medium, .large]`, Liquid Glass at `.medium` transitioning to editor surface when expanded/scrolled); open wide: full-width bar-clearing rounded-34 modal card (`WatchHistoryModal`, right vertical tab bar unobstructed) with two **independent** vertical `VStack` columns meeting at the 40 pt fold (`leadingPane` left for even seasons, trailing right for odd seasons, so expanding an inline date picker in one column never grows or pushes cards in the opposite column); `HeroMetaRow` trailing badges align flush trailing in closed/tall and inline beside genres open wide | `"Watch history"` inline, leading 44 pt Close only (no top-right `⋯` menu, matching web) | live progress bar (single-row open wide/tall, stacked closed), whole-series bar (`white/5`, `r16`: `series.title · N of M watched` — stacked closed, bordered 32×32 calendar button, bordered `Mark all watched` / `Unmark all` capsule, expanding `InlineDatePanel` inside when dating open episodes), native 3-mode `Picker(.segmented)` (`Tap marks` / `Up to here` / `Tap sets a date`, shortened `"Set a date"` closed) + `? Legend` toggle + hint + collapsible 5-state legend; season cards (`white/5`, `r16`, 44 pt header, 5-column `MarkChip` grid with `CoordinateSpaceConverter` drag-to-paint, inline `DetailLine`, inline `InlineDatePanel`) |
| Episode | closed: bar-clearing rounded-34 bottom card (`ClosedBottomCard`, `.large` height, 8 pt above bottom bezel, full-bleed grabber + header swipe-down); held tall: `.sheet` at `.large`, grabber, swipe-down enabled; open wide: full-width bar-clearing rounded-34 modal card split at the Duo's physical fold (facts left, rolling credits right, right vertical bar unobstructed); the `editor` Episode background | Close leading; ‹ and › trailing, separate 44 pt glass circles (matching the system Back button) 8 pt apart, inset 20 pt horizontally and 16–20 pt from the top edge (disabled circles keep non-interactive Liquid Glass `.glassEffect(.regular, in: .circle)`; no centred `S01E01` title); stepping via `‹ ›` or horizontal swipe left/right runs the web's directional `PageSlide` + still crossfade | facts (the title as the web steps it by window width: `title1` phone type below 896, 48 bold on a 0.96 line at −0.03em from 896, so open wide), auto-scrolling credits across all poses (tightened open wide spacing, stops on first touch); live record row with watch toggle, date picker, and See full history |
| Cast & crew | Overlays · Panels: closed bar-clearing rounded-34 bottom card (`ClosedBottomCard`, 8 pt above bottom bezel, Liquid Glass when short → show backdrop colour when expanded); held tall `.sheet` `[.medium, .large]`, grabber, Liquid Glass at `.medium` → show backdrop colour at `.large`; open wide `SeriesWidePanels` from right of the fold to the trailing display edge with dim scrim blocking left interaction, tap-outside and swipe-right dismiss | "All cast & crew" (open wide with the web's subtitle "Tulsa King · 394 people"), leading Close | uniform horizontal rails (20 closed, 24 tall, 28/24 open wide), transparent-at-rest department headers lifting into pinned Liquid Glass capsules while scrolling, rows face 44 (56 open wide) + name 14/20 semibold (15/22 open wide) + role white/60 12/16 (13/18 open wide), the web's `SHEET_FACE`, 8 above and below, 12 between (16 open wide); 20 cast and 6 a crew section, then inset 44 pt "Show all N" bar aligned to the rows |
| Your circle | closed: bar-clearing rounded-34 bottom card (`ClosedBottomCard`, Liquid Glass → show colour when expanded); held tall `.sheet` `[.medium, .large]`; open wide `SeriesWidePanels` right of the fold | "Your circle", leading Close | people you follow who have the series grouped by state (Likes it, Stopped, Watching, Up to date, Finished, Wants to watch), closest taste match first; opened from `CircleRow` inside Seen-before card (under hairline) or standalone under `ProgressLine` |
| Synopsis | Overlays · Panels: closed bar-clearing rounded-34 bottom card (`ClosedBottomCard`, `CappedScroll` hugging content height up to max screen height and scrolling past it, swipe-down dismiss while it fits, 8 pt above bottom bezel, Liquid Glass); held tall `.sheet` as tall as its text up to `.large` (pre-measured via `SynopsisProbe`); open wide `SeriesWidePanels` right of the fold (dim scrim, tap-outside & swipe-right dismiss) | "Synopsis" (open wide the series' name under it), leading Close | paragraphs in `body` white/80, 16 apart, 16 top, 28 bottom closed/tall; held tall: the page's measured column (its inset and width, never wider than the sheet); closed card: `Spacing.s20` each side; 28 leading, 24 trailing, 24 top open wide |
| I'm up to… | Same presentation and surface as `Synopsis` (owner 7 Dec): closed bar-clearing rounded-34 bottom card (`ClosedBottomCard`, `.fit` `CappedHeightLayout`, `CardLiquidGlassFill()`, pure `UpToPanelBody` with no nested `NavigationStack`); held tall `.sheet` hugging measured content height up to `.large` on default system Liquid Glass; open wide `SeriesWidePanels` right of the fold (`PanelMaterialFill()`) | closed & open wide: "I'm up to…" inline + leading 44 pt Close ("Which episode did you watch last?" in body); held tall `.sheet`: "Which episode did you watch last?" inline + leading 44 pt Close | dark `black/25` season tabs with 6 pt progress dots; shared `MarkChip` grid with monochrome `target` double white ring, `preview` (`white/22`), and `struck` later watched episodes; live `upToHint` line; 3 web `When` radio cards (Just now / On release dates / I don't remember) + white primary CTA |
| Settings | a modal from the app-wide gear (`X-settings`, 9 Dec), × closing it back to where it was opened: closed the bar-clearing rounded-34 bottom card (`ClosedBottomCard`, `.large`), held tall the `.sheet`, a section pushing inside it with Back; open wide the full-width bar-clearing card (`WideModalOverlay`, `panel` surface) with a 372 pt sidebar and the picked section beside it (× stays). One `SettingsNavigation` across the forms, so a fold keeps the place | its own header in every form (`SettingsHeader`: title centred, leading 44 pt × at the list, ‹ on a pushed page) | menu rows (`MenuRowLabel`): the member (`@handle` in `display` 40/48, member since, episodes), Your data, On tvseri.es (copy and paths from the config record, `GET /api/app/config`, bundled defaults; external mark; no service names or logos), About (Privacy, Acknowledgements), Sign out after a confirm; the version. Your data: the delete card and its type-to-confirm alert |
| Sign-in prompt (parked) | `.sheet` `[.medium]`, grabber | title "Sign in", Cancel `.cancellationAction` | Sign in with Apple, then Google and email code as kit capsules (Apple sign-in is an owner decision) |
| Season panel | closed: `ClosedBottomCard(.fit)` + `CardLiquidGlassFill()`; held tall: measured `.sheet` up to `.large` + `SheetClose`; open wide: `.popover` anchored under `Season N ⌃⌄` (`presentationCompactAdaptation(.popover)`) | "Seasons" (closed / held tall), none open wide | pinned `Continue · SxxExx` / `Start · S01E01` cyan pill when active episode is in another season, search bar when > 12 regular seasons, rich `SeasonRow` with subtitle, coloured state (`eye.fill` + `"Watched"`, `pinkLight` airing/year), checkmark, and `3 pt` segmented mini progress bar |
| Date panel | not a sheet: inline in its host (Components) | — (a tap applies; no Done) | — |
| Confirms | `.confirmationDialog` attached to its control | — | the destructive action + Cancel |

- Every sheet (Settings excepted: one header of its own across its three forms, as its card draws): a `NavigationStack` inside, `.navigationTitle` inline and centred, `.presentationDetents` + `.presentationDragIndicator(.visible)`, swipe down dismisses (confirm unsaved changes with a `confirmationDialog`). Liquid Glass is the system background at partial detents; at `.large` it turns opaque. Never a hand-drawn header.
- Close is the system's `.cancellationAction`, which puts it in the leading top corner (owner, 7 Dec; HIG Sheets: a single-view sheet's dismiss belongs on the leading edge of the top toolbar): a 44 pt glass circle (matching the system Back circle) with a 16 pt semibold xmark (`SheetClose`). Other toolbar actions go trailing. Every sheet and cover with a Close: Cast, Synopsis, I'm up to…, Episode, the history editor, Settings, the Remote sheet; the Remote popover has none. Cancel and Done only where something is saved.
- Sheet toolbar buttons: each its own 44 pt glass circle, 8 pt apart, a separate `ToolbarItem` with `.sharedBackgroundVisibility(.hidden)`; never one shared capsule (not ⋯ with ×, not ‹ with ›).
- Toolbar items use semantic placements (`.cancellationAction`, `.confirmationAction`, `.primaryAction`), each a `Label` with title and icon so the Duo's vertical bar and overflow menu can use either; priorities with `visibilityPriority`.
- Sheet content: `List` / `Form` `.insetGrouped`, native rows, headers, footers and swipe actions; the Remote is the one exception.
- Inspector: open wide, series panels that stay open while the page works (Cast, Synopsis): full height to the display edge, starting right of the fold, the side bar floating over its trailing strip, the `panel` surface; closed: bottom cards; held tall: sheets.
- One overlay at a time; a confirm over a sheet is the one exception. Edit watch history from the Remote closes the Remote first.
- Every screen presents through one host (`DuoOverlayHost`, state in `OverlayPresenter`): held tall the `.sheet`, closed the `ClosedBottomCard`, open wide the screen's panels. The next overlay comes only once the one before has gone (the sheet's `onDismiss`, the card's or panel's removal animation completing), never after a fixed wait; a request while one is leaving waits for it, the latest winning. A fold or rotation re-forms the open overlay: a card and a panel swap in one move, a sheet and an in-page form hand over the same way.
- The bars, status cluster and sheet chrome on the boards are stand-ins: none of their sizes is hard-coded.

## Safe areas and the fold

- Never pad to guess a bar's inset: the page margin sits inside the safe area, and art runs under bars with `.ignoresSafeArea()` or `backgroundExtensionEffect()`.
- The fold is a 40 pt band (x 455–495 open wide, y 455–495 open tall). Read it with `reservedRegions(kind: .division)`, options `.includeInactive`, checking `isActive`; never hard-code it.
- Fixed controls, toasts and inspectors stay out of the band; scrolling content may cross it. An inspector starts right of the fold.
- The system keeps sheets, alerts and context menus clear of the fold.

## Layout per pose

- **Closed:** the web's phone layout, made native.
- **Open tall:** the same layout, 4 columns; the tab bar floats at the bottom.
- **Spotlight:** centred in portrait (closed and held tall), as the web at those widths; left-aligned open wide (owner, 6 Dec; the closed and tall Home boards need redrawing).
- **Spotlight stage:** closed and held tall the web's phone stage 576 with the logo capped at 260 × 70; open wide the web's desktop logo cap 460 × 150 and stage `clamp(400, screen height, 788)`, as web 01cac0082 (owner, 7 Dec). The `tvseri.es` vector wordmark (`BrandWordmark`, exact web `LOGO_PATH`) floats top-left over the Spotlight (20 pt closed/tall, 24 pt open wide) at the page margin and scrolls up with it; the signed-out You screen shows it in the same spot (`floatingWordmark`, Kit/FloatingWordmark.swift). It is centred on the line of the system's top-right controls in every pose (owner, 9 Dec): closed and open wide, where the window has no top inset, the clock of the status pill topping the vertical bar, 92.5 pt down (measured on the simulator and device closed: no API reports the pill, the status bar frame is 2 pt tall there); held tall the status bar's row across the top (clock, Wi-Fi and battery on the right, as the Duo boards draw it), half the window's top inset. Other iPhones keep their clock top-left, so there it sits 16 under the status bar.
- **Episodes wall held tall:** 2-column grid rounds a single folded open tile up to 2 so Focus sits full-width on row 1 and 2 side-by-side episode tiles fill row 2 cleanly before "Show all N episodes".
- **Row headers:** Home's rows have no rule, as the web's `RowHeader`; `SectionHead` keeps it.
- **Open wide:** full width: wide heroes and rows running under the vertical bar, two panes meeting at the fold band.
- **Series hero:** the art owns the first screen; the hero block hangs from its foot (32 pt above it closed and open wide, 24 above the tab bar open tall) with web vertical rhythm (`16/24` title→meta, `16/20` meta→progress, `20/24` between progress/prompt/description/actions, `40/40/48` actions→cast). Order: title art, meta line, progress line, Seen-before prompt, description, ★ rating beside the eye, heart and bookmark circles (the web's `HERO_ACTIONS_ROW`: closed and held tall the rating left and the circles right, open wide the circles 48 after the rating); Created by and the faces start the next screen under the foot. Open wide, the title, meta line, rating and circles keep the left display while the progress line and Seen-before card span up to 730 pt (progress facts beside the bar, single-row prompt) and the 3-line synopsis + Read more spans up to 973 pt, matching web production. Nothing above the foot moves as the answers land (`SeriesHeroStagesTests`): the synopsis block is always its clamp's lines plus Read more's row tall, empty under a short synopsis, and a failed `/me` says so in the progress line's own box.
- Side-by-side columns share one height: `HStack(alignment: .top)`, children `.frame(maxHeight: .infinity, alignment: .top)`, the stack `.fixedSize(horizontal: false, vertical: true)`. Buttons share a bottom edge; never a button under only one of two columns.

## Motion

- **Cold launch & splash:** `UILaunchScreen` draws solid `Ground` (`#1c2223`, never black) from frame 0. On cold process start only, `LaunchSplashOverlay` ("Simple Fade", matching `tvseries-ios-splash-explorations.html`) draws centred pure-hue elliptical cyan `(28%, 34%)` and pink `(74%, 70%)` washes that stagger-bloom part-way (the fade carries them out) while the `42/45/50 pt` white `BrandWordmark` scales in (`0.97 → 1.0` over `280 ms`) and Home prewarms above-the-fold Spotlight and Continue Watching artwork into memory (`660 ms` min beat, `920 ms` ceiling), then fades straight out (`220 ms`; `150 ms` under Reduce Motion) into Home. Never re-triggers on warm resumes.
- System springs, sheet physics and press states everywhere; calm by default. No custom entrance animations inside overlays.
- **Zoom push & Spotlight push:** tiles, posters, cards and open buttons zoom into the series page (`seriesZoomSource(_:)` → `.matchedTransitionSource(id:in:)` + `.navigationTransition(.zoom(sourceID:in:))`) and shrink back into the same source; full-bleed Spotlight slides use the standard native push/pop (`SeriesRoute.zoom = false`, owner 7 Dec). The Spotlight holds its slide (no auto-advance) from tap until Home shows again. `NavigationPopLock` temporarily disables `UINavigationController`'s interactive pop / content-pop / zoom-dismiss gestures while any in-page overlay (`SeriesWidePanels` / `ClosedBottomCard`) is open so scrolling inside an overlay never pops the series screen.
- **Ground:** the series page's ground is the opening tile's API colour from the zoom's first frame (`SeriesRoute.color`), then the series' own; the hero's words and controls fade in over it (placeholder → page, 0.3 s ease-out). Push and pop crossfade one ground into the other; nothing flashes the app's ground in between.
- **Mark watched:** the EyePill's state change with `.sensoryFeedback(.success)`; toggles get `.selection`.
- **Elastic stretch on every full-bleed hero** (series hero, Home's Spotlight): pulled down past the top, the art stays pinned and scales from its top edge, then springs back with the scroll view; one modifier, `elasticHero()` (Kit/ElasticHero.swift).
- **Remote popover (open wide):** the system's popover motion from the bar's ⋯.
- **Spotlight:** native paging scroll view (`scrollTargetBehavior(.paging)`) so swipes track the finger cleanly without firing a slide's link; fractional scroll position continuously interpolates one unified ground colour across both slides' fades and the entire Home background in lockstep. 8 s auto-advance pauses on touch, offscreen, while covered by Search (`searchOverlayOpen`) or a pushed route (`homeStackCovered`), with Reduce Motion and with VoiceOver, so zoom-back returns seamlessly to the exact slide and colour.
- **Rows:** every horizontal row (`EdgeRow`) flicks as far as its momentum takes it and lands with a tile on the page margin, as the web's `snap-x snap-mandatory` (`row.css`): `.viewAligned(limitBehavior: .never)`, never the default limit, which holds a swipe to one page closed and held tall.
- Context menu previews keep the tile's radius as they lift.
- **Leaving the flow:** a part the viewer sends away (the Seen-before card) fades and lifts 4 pt in 120 ms ease-out, then its gap shuts in 240 ms on the sheet ease and what's beside it glides into place; asked back, it reverses. One piece for every such part: `FoldAway`, with the web's fold timings (`Kit/Motion/Fold.swift`). Reduce Motion: the fade stays, the gap snaps.
- Reduce Motion: nothing travels, fades stay.

## Loading

- A screen's first frame is its real components on a placeholder answer, `.redacted(reason: .placeholder)`: the same blocks, tiles and lines as the loaded page, never one panel or a spinner.
- One view tree: the page draws its real components on the placeholder answer and then on the answer, in the same branch, so nothing is rebuilt; never a crossfade of two pages.
- `placeholderPage()` on the page: redacted, untouchable and hidden from VoiceOver, with no pulse of its own; each block (a section, a lane, a card) pulses itself (`ghostPulse()`), or takes `placeholderState()` (both at once) when it loads alone. A page-wide opacity animation would redraw the page offscreen every frame (120 Hz).
- The web's ghost pulse (`animate-ghost`): opacity 1 → 0.4 over 1.2 s, ease in-out, alternating, one layer per block, never per shape (`ghostPulse()`, its animation scoped to the opacity so nothing else in the block animates). A pulse inside a pulsing block adds none (the web's `inPulse`), so nothing dims twice. It runs only while the block is on screen (`onScrollVisibilityChange`, `onDisappear`). A failed block's ghosts stay still (`Ghost` looks, in Components).
- One fill: every ghost is `Ghost` (white/5; `rkLine` on the white remote surface, where Search's ghosts stay still as the web's `GhostResults`). A line of text still to come is `GhostLine(token)`: a hidden space in the text's own type token gives the line box (so it follows the pose's sizes and Dynamic Type), a 12 pt r4 bar across it, as the web's `TextLine`; `GhostText` stacks a paragraph's lines. Every line is ghosted, at the real line count.
- Your circle on a series page (`CircleLineSlot`, the web's `data-show-circle`): before the member's answer its box comes from `CircleRowHint` (versioned, per signed-in member, cosmetic only), never a guess. A member known to follow nobody: no box. This series' last answer here had the row: its exact box from the first frame, a flat ghost of the row (and the Seen-before ghost grows by the card's 49 pt circle slot), kept for the visit. Else (a first visit): nothing, and the row fades in.
- A ghost never shows a value or its colour (owner, 9 Dec): on a placeholder answer the taste meter is six white/5 bars, a tier's word, glow, bloom and underline go neutral (`TasteLevelTheme.resolve(_:redaction:)`), the New to you tag is a flat ghost, Both watch's date line has no tone and Where your tastes split shows its tracks without a share.
- The one failed state is `RetryLine` (Kit/RetryLine.swift), the web's `FailedCard` in the look of its place (`failedLooks.ts`): "{part} didn’t load.", "The rest of the page is fine." (`detail`, nil for one line) and Try again with the refresh glyph on the #232a2b card with its white/8 rim. `.block` (profile blocks, settings; `BlockError.tsx` `FailedBlock`): the warning glyph, centred, Try again 32 pt; `minHeight` holds the part's loaded space. `.row` (Home rows and sections, the series page and its sheets; `ROW_FAILED`): left aligned, title-3 over body-sm white/80, Try again 36 pt (`CapsuleSize.compact`); from a 560 pt room it lies in a line after the series mark and hugs it, narrower it stacks across the room. A row's card lies over the place's failed ghost, and a slot shorter than the card grows to it (`SectionFailedSlot`). Never a bare line of text and a button.
- A viewer's control whose state isn't known yet is a flat ghost in the control's own box (`ghostFace`: the real label sizes it, unseen; no glass, ring or border), as the web's `ButtonFace`, never a stateless button.
- A picture behind a loading tile gets the web's static frame (white/5, black for stills, a white/10 circle for faces), never a pulse; a redacted placeholder's poster is white/5; title art and heroes have none.
- Pictures fade in over 0.6 s on the web's ease-out, cubic-bezier(0.23, 1, 0.32, 1) (`spotlight.module.css`), once downloaded or read from disk; one already in memory is there at once.
- Nothing moves when the answer lands: frames, aspect ratios and reserved title lines are fixed up front.
- Reduce Motion: the pulse rests at full and pictures appear without a fade.
- A spinner appears only inside a loading button.

## Navigation

- **Tabs:** `TabView` shows `[Home · Discover · Library]` in the main pill (all three using the matching outline line glyphs `home22`, `layoutGrid22`, `library22`) + detached Search circle (`Tab(role: .prominent)` on iOS 27), both signed in and signed out (owner 8 Dec). Nothing sits top-right on Home or Discover (no duplicate profile button). Closed and open wide the tabs sit in the system's right vertical bar; open tall they float at the bottom with `.tabBarMinimizeBehavior(.onScrollDown)`. The tab bar stays visible on pushed pages.
- **Search:** redesigned overlay (`Search-redesign.dc.html`): detached Search circle (`Tab(role: .search)`) at the end of the tab bar (plus `⌘K`/`⌘F`) toggles a white (`rk-*`) card over a 70% ground dim without leaving the current tab. Bottom search pill + 44 pt Close circle pinned 8 pt above the keyboard when up (or 8 pt above the bottom bezel when the keyboard is down in Closed/Wide Duo); closed matches the full-width keyboard while typing (the keyboard covers the vertical bar) and contracts to clear the vertical bar once the keyboard drops; open wide on the right display only (right of the fold); held tall up to 653 pt (4-across posters, desktop people with known-for). 150 ms debounce, 250 ms stall dim & static ghosts, in-memory query cache, signed-in/out scoped Recent series chips; dismissing clears the session; Back from a typed search result restores the query and results with the keyboard open, while Back from an empty-query Recent chip returns cleanly to the underlying tab; signed in also searches `@handle` members and overlays Watched badges.
- **Library** (was You; owner, 9 Dec, prototypes `X-hub-root` and `X-list-*`): signed out shows the Option A full-bleed rotating Sign-In screen (`S04E01 · SIGN IN NEEDED`, 12 TV scenes from `GET /api/app/content/scenes` with bundled Severance offline fallback, randomised on launch and on tab re-entry without consecutive repeats, `Sign in` white primary capsule + `Keep browsing` Liquid Glass capsule returning to Home); signing out keeps Library open on it. Signed in it's a `NavigationSplitView` over the owner's one `ProfileSession` and one presentation host (`ProfilePresenter`): open wide, the sidebar (the system's 320; owner, 10 Dec) holds the menu (LIBRARY-STRUCTURE-10DEC: your compact identity in the place of a "Library" title, the handle, "N episodes · N finished", Edit and a Share circle, then Overview, Calendar, Watching, Watchlist, Finished, Favourites, Stopped, History, Circle, Your year, the web's tab order; glyph, name, count, Overview naming the next episode, the shown page marked) beside the chosen page (`LibraryDestination`, Overview until one is picked); the sidebar is your profile, as on the web, so there is no Your profile page; Overview is the web's owner overview (Get started, Up next with In progress, the six lanes, From your circle, Favourites, Recently watched, Pick one and the year so far) with the full identity at its top only where the menu isn't beside it (closed, held tall, open wide with the panel put away), so the identity shows once; a page's own panel carries no identity; held tall the page fills the screen and the menu slides over it from the leading edge (the system's `prominentDetail` overlay with its sidebar toggle, about 60% wide, as Mail on the Duo; picking a page puts it away; never a split at the fold); on Calendar and History the sidebar holds the page's own panel (the month grid, the month index) in place of the menu, with "Library" back to it, open wide beside the page and held tall sliding in from the same one button (a pick slides it away), so a page never adds a second slider; Calendar's month grid is on screen once (`LibraryCalendarForm`, owner and the panel and actions audits, 10 Dec): in the page wherever it has room, else in the slide-in panel, and Today ‹ › always in the month's header, never the bar (the web's `MonthButtons` at every width; the narrow header's name at title3 and ‹ › one 88 pt capsule; closed, where the card's 285 pt can't hold "September 2026 ⌄", Today and ‹ › in one row, Today ‹ › go under the name; Today gives way only at the largest type sizes, never the name). From 768 pt (the web's `md`: open wide with the sidebar put away) the web's desktop calendar (the month with its summary, Today and ‹ ›, six weeks of poster cells and the legend; a day opens as the popover on its cell); open wide beside the sidebar the month in the closed display's cells with its summary, Today and ‹ ›, and the picked day under it, the sidebar's panel being the web's "Months with dates" (a row per month with dates, "N series", the shown one white/10, then No date yet, which scrolls the page to it) (the page's own title names it: the sidebar never repeats it); closed and held tall the title with the month's summary and the picked day's week strip, whose "December 2026 ⌄" is the grid's one trigger (no Months bar button). One summary line in every form; where the controls go is `librarySidebarHostsPanel` alone (false whenever the sidebar doesn't show the panel: put away, or the menu after "Library"); closed and held tall "Library" then the month name brings the grid back; closed the page slides in its own; closed the page slides in its own; every panel row shares the menu row's chrome (`menuRowFrame`; the menu rows are Settings' `MenuRowLabel`); the sidebar is the page's ground with the menu or panel on one dark frosted panel inset 8 (rgba(30 30 32 / 0.72), white/8 hairline, top sheen, r24: `LibrarySidebarSurface`, glass level `L-hub-refined` v1; no system glass sidebar, no glass rows); a list screen's first frame is its own shelf's ghost grid, as many tiles as the shelf last held (`ProfileLibrary.placeholder(owner:shelf:lastKnownCount:)`), never the last shelf's tiles; closed it collapses as iOS does, to the root list (your compact identity, Get started, the Up next card, Paused while there's no card, then a row per destination with what's in it and its count; Overview has no line, the card sits above it), pushing the page with Back. Menu rows are airy (owner, 9 Dec): 64 pt with a line under the name, 52 without, 12 pt padding, 3 pt name-to-line, 6 pt between rows. Selection, the menu's visibility, the collapsed column and pushed routes live above the split view (`LibraryNavigation`), so folding and turning keep them. The split view's visibility is a function of the pose its body reads and the viewer's choice (`visibility(in:)`); its own writes count only held tall, where they are the viewer's toggle or edge swipe, and a turn or a pick puts the menu away. Open wide the panel button (`LibraryPanelButton`, leading) and the Settings gear (trailing) sit on the page's bar whether the sidebar shows or not, as the Duo moves a page's actions into its vertical bar; held tall and closed the gear sits in the sidebar column's toolbar (the root list's, closed). Paused is a lane on Overview, not a page. Every page's controls are plain system toolbar items (each a glyph and a label, so the Duo moves them into its vertical bar), as Mail's. A shelf's are Filter and Select (`.topBarTrailing`, `.high`), mounted from the first frame and disabled until the shelf lands; in select mode Select gives way to Done (`.confirmationAction`, the check glyph), toggled with `.hidden()`, never created late (audit 10 Dec). No ⋯ until it would hold three items, then a `ToolbarOverflowMenu`. The bulk bar is pinned at the page's foot (`safeAreaBar`, the web's sticky `ActionBar`), with no Cancel (Done leaves select mode); its toast says what it did in the web's words and offers Undo, the reverse write (a re-add takes each series' original date, so it returns to its place); after a partial write it says how many failed and offers Try again for those, as the web's. Overview's Paused Stop all is the same bulk stop with the same toast (`ToastCenter.showBulk`): only the rows that failed come back. A toast while selecting rises above the bar (`ToastCenter.pinnedBarTop`). Settings appears once. Filter opens one shared sheet (`LibraryFilterSheet`, medium and large): Find on top, then the page's own sections (a shelf's Status on Watching and Sort; History's Came from and Jump to), and Reset once anything is set. No search field or Sort pull-down besides it, so the Search tab stays the bar's only magnifier (owner, 9 Dec). A summary line under the title ("All · Last watched") says what the list shows and reopens the sheet. A member's profile (from Circle, Search, a series' circle, Home or Discover) is one page whatever opened it (`MemberProfileScreen`: their header with Follow, Share in the toolbar, the web's tabs, every link wired; 10 Dec audit), pushed over the page; the menu beside it stays yours.
- **History open wide** (owner, 10 Dec): the diary takes the web's layout for the width it really has (its own measured width standing in for the web's viewport): from 768 the desktop row (56×84 poster, the show at 20/28 semibold over the code line at 14/20, the bordered source tag and a 22 pt runtime in their own columns, the 72 pt day rail), below it the phone's (40×60 poster, the show at 16 sharing its line only with ⋯, the code line under it with the source's logo and a 15 pt runtime at its end, a run's count giving way first, the 44 pt rail; the web puts logo and runtime on the show's line, which on the Duo closed left the show ~80 pt). Beside the panel the page is ~520 pt, so it's the phone's rows; panel put away, the desktop rows. The show may wrap to two lines on the phone row (the web cuts it at one). The sidebar's panel never repeats the page's name (the page's `display` title is the one). Came from and Jump to live in one place, by `librarySidebarHostsPanel` alone: wherever the sidebar holds the panel (open wide, held tall) it holds them in the web's order (Came from's fold row, white with × when a source is picked; then Jump to: This week, the years folding to their months, five before Show all) and the page has no Filter button; otherwise the one Filter sheet holds both, with no slide-in. One `ProfileHistoryJumpList` draws Jump to in the panel and the profile's sheet. Beside the panel the filter summary under the title is plain text.
- **Discover** (owner, 9 Dec, board `D-refined`): one answer, `GET /api/app/discover` (public): the hub's name and line, six lenses (Duration, Decade, Country, Language, Network, Theme), then Essentials, All-time favourites (numbered posters, `RankedPoster`), Go deeper's cards and Genre's tiles, in the web's order. Closed and held tall the web's phone page: the name, the lenses as pills (`PillRail`, the Library shelf chips' rail, no glyphs as the board), the chosen lens's grid (`DiscoverLensGrid`: first tile full width 190 tall, then two by two at 118, the pose's gutter), the sections under it. Open wide the name and the lenses move to the Library's frosted panel (`LibrarySidebarSurface`, lens rows are `MenuRowLabel`) in its own 431 column left of the fold (`LibrarySidebarSurface.wideColumn`; the Library's system sidebar is 320 there, so the panel is wider on Discover) and the same page scrolls on the right, its margin starting after the fold band as a column the closed display's width (closed pose metrics, as the Library's calendar panel). The chosen lens lives in `DiscoverRoot`, above the poses. Every tile, chip and card opens a landing (`/api/app/discover/<kind>/<slug>`) or a kind's index (`/api/app/discover/<kind>`: country, decade, language, network), pushed full width in Discover's one stack; every poster opens its series. One `LandingScreen` draws every kind: the hero (crumb, name or network logo, meta, line, facts, related chips, and open wide the Spotlight right of the fold through `FoldPanes`), the server's sections by kind (row, switch, Where to start, numbered list, grid; an unknown kind is skipped), and the end card whose Back to Discover returns to the hub (`DiscoverNavigator`). The page is the landing's ground colour. Loading draws the real page on placeholder answers (`Discover.placeholder`, `Landing.placeholder(_:)`); a failed section keeps its room with Try again; no answer at all is the unavailable screen with Try again.
- **Landings from anywhere:** a series' genres, keywords, country, languages and network, What's on's `All on {network}` and a member's taste-split genre push the landing in the stack they're in (Home's, the Library's), as the web links into Discover from every page; `.landingNavigation(path:)` registers `DiscoverRoute` on that stack with a `DiscoverNavigator` over its path. The server sends each link's target (`LandingLink`); a word without one stays plain.
- **Page names:** tab roots draw their name in the content as `display`; `.navigationTitle` stays for VoiceOver with `.toolbar(removing: .title)`.
- **Series page:** a push, never a sheet. System Back (and edge swipe) as its own glass circle on the leading side; top trailing one capsule [Share · ⋯] beside the status cluster (`ShareLink`, then ⋯, which opens the Remote, as Apple TV, Music and Podcasts detail pages); the art runs under it. In the side bar: Back at the top, then that capsule. The hero keeps eye, heart and watchlist beside the ★ rating. Person page: Back · Share.
- **Person page** (PERSON-10DEC, boards `P-refined`, `P-states-*`): a push on the stack it opened from (`PersonRoute`, registered with `seriesNavigation()`), from a cast row or a face's "Open person" (the overlay closes first, then the push: `opensPeople`), Search's people, a collaborator or a family name. One answer, `GET /api/app/person/{id}` (public), each section its own state (`absent` leaves it out, `failed` draws `SectionFailedSlot`); signed in, `/me` adds each series' watched mark and the Watched line, and a failed `/me` draws the page as signed out. The web's order in every pose: the head, Known for, Career, Series, Frequent collaborators, Awards; open wide the head is two panes at the fold (`FoldPanes`: the portrait, name, facts and links left; the biography, family and Watched right) and Series runs in two columns; a sparse person keeps the right pane empty. The awards line scrolls to Awards; Career's "All 26" unfolds Series and its guest row picks the Guest filter. Biography and Awards are the series' overlay forms: closed the bottom card, held tall the sheet (`SynopsisSheet` with the person's words), open wide the inspector (`InspectorOverlay`, shared with the series page). The Career chart and the Awards cards sit on a lane (`laneSurface()`: black/22, r16).
- **Signed out, like the web:** no welcome screen or login wall. Home, series and person pages work for everyone; signed-out Home starts directly with Spotlight then Top picks (`Personal.tsx`). A mark, Watchlist or Favourite asks to sign in when tapped.

## Different from the web, and why

- **The Seen-before card leaves in two steps:** the web's `PromptFold` fades (120 ms) while its height shuts (240 ms); the app fades and lifts first, then shuts the gap (the web's own `leaveFold` order). The hero hangs from its foot, so which side of the gap stays still changes with text size and pose, and a card still visible under a moving clip would slide one way or the other; invisible by the time the gap moves, it never slides or squashes.
- **Header → tab bar and vertical bar:** the system places bars per Duo pose. The web's "no bottom tab bar" rule comes from Safari's address bar, which an app doesn't have.
- **Outline pills → bordered capsules in content, glass on the floating layer;** outline circles → glass circles (HIG Buttons, Materials).
- **Hover → press states, long press and context menus:** touch.
- **Dialogs → native sheets, inspector, menus and confirmation dialogs:** headers and rows are the system's.
- **Panels are plain system glass, not tinted with the page colour:** the glass already takes on the art's colour (HIG Liquid Glass).
- **Watch history → full-screen cover:** a long, multi-part task (HIG Sheets).
- **Segmented, season menu, page control, switch → native controls.** The toggle is tinted white/50 because its knob can't turn ink; season menu rows lose the web's pink. The Spotlight's page control draws Apple's dots and timer pill, sized by the system, not the board's 7 pt dots and 24 pt pill; its frame is placed so its end dot lands on the board's (`k-pages`, 10 in from its ends) and it centres on the board's 26 pt row.
- **Underlined links → link + chevron:** iOS plain buttons aren't underlined.
- **Date picker dialog → the date panel inline in its host:** one overlay at a time (HIG Sheets); a tap applies and Undo goes in the toast, so no Done.
- **Dynamic Type:** the web's sizes are the default and scale with the reader's text size (the web leaves it to browser zoom).
- **System chrome in SF:** the system draws bars, titles, menus, pickers, segmented controls and dialogs; restyling them breaks native behaviour (HIG Typography).
- **Pink small text → pink-light everywhere:** the web mixes #ff0080 and #ff4da6 for 12–13 pt words; the app uses the web's AA step for all of them.
- **App tint = white:** the selected tab, toggles, links and the date picker take it; the web has no tint.
- **Toggle on = white/50:** the native switch's knob is always white, so a solid white track would hide it (3.2:1 knob to track).
- **Dark only.**
- **Hover → press states; loading adds a spinner:** touch has no hover (HIG Buttons); the web only dims a loading button.
- **Progress line: hover background → chevron.right after the text:** the chevron says it opens Watch history (HIG Disclosure controls). **Season line: hover preview → long press.** **Cast faces: hover grows a face → the stack opens Cast & crew, long press a context menu with a preview.**
- **The Seen-before card and synopsis span the wide hero like web production (owner, 7 Dec):** open wide, the Seen-before card uses the web's single-row 730 pt layout and the synopsis keeps 3 lines + Read more (up to 973 pt) instead of 1 line, matching Safari on the Duo.
- **The synopsis sheet is the system's full-width sheet with its text in the page's column:** Safari's sheet is the browser viewport (about 382 pt on the Duo); the app's text runs where the page's does, so the lines read alike.
- **"Last watched" pill and episode strip on the standard material:** no Liquid Glass in the content layer (HIG Materials); same look.
- **Faces 44:** the face is the target; the web's phone faces scale with the row.
- **Pick One stacked layout below `1280 pt`:** matching web's `xl:` (`1280px`) breakpoint (`PickCard.tsx` + `layout.ts`), `PickOneCard` keeps its stacked, centred hero composition (`RESULT_WHY` hidden) across all three iPhone Duo poses (`Closed` fan 0.55 / cap 0.64, `Held Tall` 0.90 / 0.80, `Open Wide` 1.0 / 1.0 full `180 × 270` poster).
- **TMDB `.svg` rasterization:** sized TMDB endpoints in `TMDBImage.sized` rewrite trailing `.svg` title-treatment and network-mark URLs to `.png` so Kingfisher / `UIImage` decode vector TMDB marks cleanly instead of falling back to text.
- **Role-based context menus & previews:** iOS adds role-specific long-press menus across Home/Search tiles (`SeriesMenuContext`), aired episode tiles (`EpisodeContextMenu`), cast/guest faces (`CastFacePreview`), and the Hero Whole-Series Eye (`Mark whole series · I don’t remember when`, `Edit watch history`), hiding unavailable actions instead of dimming them (`HIG Context Menus`). Signed-out tiles offer `Share series` + `Sign in to track` only. Surfaces with drag gestures or interactive controls (`SpotlightCarousel`, `PickOneCard`, Feature/Toy cards, `SeasonLine`, `ChipPaintGrid`, `RemoteKeys`) keep system `.contextMenu` off.
- **Remote letter chips hidden:** shown only with a hardware keyboard. **Key press:** the web's 1 pt press-down stays; the hover fill becomes the pressed fill.
- **Toast card → glass capsule, placed per pose:** it floats over content (HIG Liquid Glass); the web's bottom right, 24 in, becomes per pose, clear of the side bar, the fold and the tab bar; the ✕ becomes swipe away (VoiceOver: Dismiss). 6 s as the web, not 4.
- **Dialog ✕ → Close or Cancel in the sheet's toolbar; swipe to dismiss** (HIG Sheets). The web's phone-sheet dim tint (ink 40%) is dropped: iOS draws the dim itself.
- **Up to here dialog → `confirmationDialog`; Delete and Undo import dialogs → native alerts** (HIG Action sheets, Alerts).
- **Season ▾ selector → Liquid Glass `SeasonPanel`:** replaces the native `Menu` so rows keep the web's pink/watched states, `3 pt` mini segment bars, pinned `Continue` pill, and search filter for long-running shows (`> 12` regular seasons).
- **Remote open wide → `.popover` from the bar's ⋯** (owner, 6 Dec): the web's desktop popover.
- **Hero shade: one proportional recipe instead of the web's phone/desktop split at 768** (owner, 6 Dec): the Duo crosses 768 live as it unfolds, and a step there would swap the shade mid-gesture. See "Hero shade" under Components.
- **14 pt gaps → 16;** ticket text inset 14 → 16 vertical (the 4/8 scale); history chip rows sit 14 apart (web 5 on phones) for 44 pt targets.
- **Two panes at the fold, open wide:** HIG Designing for iPhone Duo: even columns, content divides cleanly at the fold. The web puts the profile's lanes side by side only from 1280 (each 416) and its tail in two columns from 768; the app's profile lanes (`ProfileLanePair`) split at the fold only where the width the page gets holds both panes at 336 (the closed page column, "never narrower than a phone's" as the web says): across the whole window they split (423 and 358), in the Library's detail column beside its panel they stack, as at accessibility sizes.
- **A picture that fails to load shows its kind's missing-art fallback:** the web handles failure only in the Spotlight and leaves a broken image elsewhere; the app treats a failed picture as a missing one everywhere, so a logo always becomes the written title.
- **Every picture fades in on load:** the web fades only the Spotlight and the countdown; the app fades every downloaded picture with the Spotlight's timing, so art never pops in.
- **ArtPlaceholder's outline 10 → 8 in:** the 4/8 scale.
- **Streaming services: the grip only drags; the place number opens the Move menu; a touch and hold on the row lifts it too** (10 Dec): the web's grip is both a handle and the Move menu's button, but on iOS a menu button opens on touch, so it can't also drag. The grip drags at once, as iOS's own reorder control does (UIKit `showsReorderControl`: "Users can drag this control"); the row lifts after a touch and hold, as Weather's list does; the HIG asks for a non-drag way ("Offer alternative ways to accomplish drag-and-drop actions… include menu commands"), so the place opens the Move menu, and VoiceOver gets the moves as the row's actions. One drag of our own for both (`ServiceDragGesture`), not SwiftUI's `reorderable()`: that one lifts only on a touch and hold, with no handle. Haptics on lift, on each new place and on drop. A drop saves the whole list once, without a toast, as on the web. No context menu on the row: it would take the touch and hold (see Role-based context menus).

- **Person page, Career:** no hover, so open wide the years sit beside each series' name (the web shows them on hover); the key sits under the title in every pose. A row opens its series and a long press gives the series' menu, not the board's custom preview.
- **Person page, collaborators and Known for:** the portrait and faces decode on the poster slot (no separate `.portrait` slot): the same 2:3 TMDB file at the same size.

## Component & design guardrails (single source of truth)

Every recurring control lives in one `App/Kit/` primitive — never hand-roll a duplicate circle, icon, or button inside a screen:

| Control | Canonical primitive | Fixed rule (tested in `DesignSystemGuardrailTests`) |
| --- | --- | --- |
| Tab bar icons (`Home`, `Discover`, `Library`, `Search`) | `AppTab.glyph` → `Label(tab:glyph:bold:)` | All 4 tabs MUST use the 22 pt outline `Glyph.*22` set (`home22`, `layoutGrid22`, `library22`, `search22`). Never mix a raw SF Symbol beside custom 22 pt glyphs. |
| Close `×` circle (toolbars, Episode bar, Inspector, Search, Closed Remote) | `SheetClose` / `CloseCircleButton` | Always `44 pt` diameter (`SheetClose.diameter`), `16 pt` semibold `xmark` (`SheetClose.iconPointSize`), matching the system Back circle. |
| Floating `⋯` button on cards & rows (Continue watching, lanes) | `MoreCircleButton` | Always `40 pt` interactive Liquid Glass circle inside a `44 pt` hit area, `16 pt` semibold `ellipsis`. On Continue watching, tapping `⋯` opens the **Remote** (never a plain dropdown menu). |
| Series toolbar `[Share · ⋯]` | `SeriesToolbar` | Native `ShareLink` + `Button` with standard SF Symbols (`square.and.arrow.up`, `ellipsis`) mounted unconditionally from frame 0 so Liquid Glass sizes and centres both icons identically. |
| Episode `‹ ›` step circles | `EpisodeSteps` / `EpisodeStepCircles` | `44 pt` glass circles, `8 pt` apart, `20 pt` horizontal / `16–20 pt` top margin. |
| Bordered capsules (`Watchlist`, `Try again`, `Calendar`, `Roll again`, `Your profile`) | `BorderedCapsule(size:active:minWidth:)` | `white/5` rest, `white/11` active, `white/14` pressed, `1 pt` `white/18` (`white/30` active) border, `white/85` (`white` active) label. |
| Watched poster pill | `WatchedBadge(compact:)` | Use `compact: true` on narrow 3-up Search posters; full pill on Home/Series posters. |
| Date picker inside Episode & History | `InlineDatePanel` | Always expands **inline** inside its host card/row — never a nested `.sheet`. |
| Series lower band (`Storyline` / `Information`) | `LowerBand` in `SeriesBody` & `InformationSection` | Separated from `RecommendationsRow` by `pose.sectionGap` (`48 pt` closed / `64 pt` wide), with `40 / 48 pt` top padding inside and full-width `SectionHeader` rule. Information uses web `bodySm` typography and `24 pt` item spacing: 1 col Closed, 2 cols Open Tall, 3 cols Open Wide (matching web `Information.tsx`). |

## Before calling it done

- Run the 5-point visual rhythm audit on Closed + Open Wide simulator screenshots before reporting done:
  1. **Icon optical parity:** every icon in the same bar/group shares one glyph family, size, and stroke weight.
  2. **Circle button parity:** Back, Close, `‹ ›`, and `⋯` circles match spec diameters and edge margins.
  3. **Bleed & clipping:** art/rows run cleanly under Duo's right vertical bar while scrolled-off content clips at `y = 0` (`TopEdgeClip`).
  4. **Section rhythm:** section gaps (`pose.sectionGap`, `headGap`) match web (including Recommendations → LowerBand).
  5. **Pose stability:** folding/unfolding never swaps view trees, pops navigation, or wedges sheets.
- A board-or-spec-vs-build screenshot pair per Duo pose shows no differences left.
- Snapshots (`AppTests/Support/SnapshotWindow.swift`, shared by every suite) draw each pose in a window of its size with the simulator's own screen insets off and the boards' bar room instead: 66 pt trailing closed and open wide, none held tall. The Duo's real vertical-bar inset is the system's and is checked on the device; if it isn't 66, the boards' bar room is what changes.
- Long titles and empty data; VoiceOver, AX3 and AX5 text sizes, Reduce Motion, Bold Text.
