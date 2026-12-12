import * as v from 'valibot';

import { AppIconSchema } from './parts';

/**
 * Discover and its landing pages, as the app draws them: the web's
 * sections, order and words, composed on the server from the web's own
 * loaders. As everywhere in the contract, a kind is a picklist and each
 * object strict; a part a kind doesn't draw is empty ('' or [] or null), so
 * a kind a later server adds is one the app skips.
 */

/** A Discover landing's kind, as its web path names it (`/genre/crime`) */
export const AppLandingKindSchema = v.picklist([
  'country',
  'decade',
  'duration',
  'genre',
  'language',
  'network',
  'theme',
]);

export type AppLandingKind = v.InferOutput<typeof AppLandingKindSchema>;

/**
 * Where a tile, a chip or a card goes: a landing, or with `slug` null its
 * kind's index (`/country`: "All countries"; `/decade`: "Before 1990")
 */
export const AppLandingTargetSchema = v.strictObject({
  kind: AppLandingKindSchema,
  slug: v.nullable(v.string()),
});

/**
 * Words that open a landing where the web links them (a series' genre,
 * keyword, country, language or network), plain words where `target` is
 * null: the web has no landing for them
 */
export const AppLandingLinkSchema = v.strictObject({
  target: v.nullable(AppLandingTargetSchema),
  text: v.string(),
});

/** One item of a meta line: its icon by name and its words */
export const AppMetaItemSchema = v.strictObject({
  icon: AppIconSchema,
  text: v.string(),
});

/** A series as a Discover row, grid or card draws it */
export const AppDiscoverShowSchema = v.strictObject({
  id: v.number(),
  /** TMDB's poster URL, '' without one (the app draws its placeholder art) */
  poster: v.string(),
  title: v.string(),
  /** The first air year ("2019"), '' when unknown */
  year: v.string(),
});

/** A network's logo, drawn white where `silhouette` (else on a light chip) */
export const AppWordmarkSchema = v.strictObject({
  /** width / height, so its box is held before it loads */
  ratio: v.number(),
  silhouette: v.boolean(),
  src: v.string(),
});

/** A landing's link chip: a theme, a sub-genre */
export const AppLandingChipSchema = v.strictObject({
  label: v.string(),
  target: AppLandingTargetSchema,
});

/**
 * One of Discover's tiles (the web's `HubTileView`): a section's door, a
 * genre. `look` says what it draws: a backdrop (`image` at `focus`), a deck
 * of `posters`, or calm (the name alone).
 */
export const AppDiscoverTileSchema = v.strictObject({
  /** The backdrop's point that stays in frame, 0–1 from the top left (the web's `object-position`) */
  focus: v.strictObject({ x: v.number(), y: v.number() }),
  /** The backdrop URL for `backdrop`; '' otherwise */
  image: v.string(),
  /** "1,234 series", "One weekend"; '' when its count couldn't be read */
  line: v.string(),
  /** The line's icon: a count of series, or One weekend's clock */
  lineIcon: AppIconSchema,
  look: v.picklist(['backdrop', 'calm', 'deck']),
  name: v.string(),
  /** A deck's poster URLs, in its order; [] otherwise */
  posters: v.array(v.string()),
  target: AppLandingTargetSchema,
  /** A network tile's logo, drawn in the name's place; null otherwise */
  wordmark: v.nullable(AppWordmarkSchema),
});

/**
 * A Go deeper card: from one of this week's trending series to a theme, a
 * network or a creator, with three of its series. `target` is null where
 * the app has no page for it (a creator's).
 */
export const AppGoDeeperCardSchema = v.strictObject({
  /** The trending series it starts from */
  from: v.string(),
  /** "No. 1 this week" */
  kicker: v.string(),
  /** "Network", "Theme", "Creator" */
  kindLabel: v.string(),
  /** "HBO · 120 series": the card's button */
  open: v.string(),
  shows: v.array(AppDiscoverShowSchema),
  target: v.nullable(AppLandingTargetSchema),
  /** The theme's, network's or creator's name */
  to: v.string(),
  /** Why it follows, one line */
  why: v.string(),
});

/**
 * Words the web writes per width: the phone's (below 768) and the wider
 * one. '' where that width draws none (the web's `max-md:hidden`).
 */
export const AppPerWidthSchema = v.strictObject({
  phone: v.string(),
  wide: v.string(),
});

/**
 * A Duration door on its ruler (`DurationRow`): `range` labels the ruler
 * over it; `apart` is the ended series, past a hairline with no ruler line.
 * `width` is its width below 1024 (pt), `grow` its share of the row from
 * 1024 (null: `apart`, a fixed width).
 */
const AppHubDurationCellSchema = v.strictObject({
  apart: v.boolean(),
  grow: v.nullable(v.number()),
  range: v.string(),
  tile: AppDiscoverTileSchema,
  width: v.number(),
});

/**
 * A decade's door (`DecadeGrid`), oldest first: `era` labels a phone's
 * ruler over it ("1990", "1989 and older"); `big` is the newest, the phone's
 * wider door (`width`, pt) and the tall third column from 768.
 */
const AppHubDecadeCellSchema = v.strictObject({
  big: v.boolean(),
  era: v.string(),
  tile: AppDiscoverTileSchema,
  width: v.number(),
});

const AppHubDecadeSchema = v.strictObject({
  /** The year axis over the grid's three columns from 768 */
  axis: v.array(v.string()),
  cells: v.array(AppHubDecadeCellSchema),
  /** At the phone ruler's far end: "now" */
  now: v.string(),
});

/**
 * Country or Language, one half of their section (`WherePair`): its doors
 * (a phone's rows, from 768 one big and three small tiles) and its index
 */
export const AppHubWhereHalfSchema = v.strictObject({
  /** "All countries": a phone's last row, the half's pill from 768 */
  all: AppLandingChipSchema,
  icon: AppIconSchema,
  tiles: v.array(AppDiscoverTileSchema),
  title: v.string(),
});

/**
 * Today's network Essentials (`EssentialsCard`), opening Network: its logo
 * (or name) before the title, its series, and its "All" link
 */
export const AppHubEssentialsSchema = v.strictObject({
  /** A phone's row: "All 86 AMC series" */
  all: v.string(),
  kicker: v.string(),
  logo: v.nullable(AppWordmarkSchema),
  name: v.string(),
  /** The pill from 768: "All 86 series" */
  pill: v.string(),
  shows: v.array(AppDiscoverShowSchema),
  target: AppLandingTargetSchema,
  title: v.string(),
});

const AppHubNetworkSchema = v.strictObject({
  /** The section header's "All" (a phone's), to every network */
  all: AppLandingChipSchema,
  /** null when the day has none (under three posters) or it failed */
  essentials: v.nullable(AppHubEssentialsSchema),
  /** Essentials' read failed: its failed card, the tiles stay */
  essentialsFailed: v.boolean(),
  /** "All networks · From AMC to ZDF": the last tile from 768 */
  more: v.nullable(AppDiscoverTileSchema),
  /** The networks: a phone's logo cards, tiles from 768 */
  tiles: v.array(AppDiscoverTileSchema),
});

/** A genre in a masonry row: its slug, its share of the row and its least width (pt) */
const AppHubMasonryTileSchema = v.strictObject({
  min: v.number(),
  slug: v.string(),
  weight: v.number(),
});

const AppHubGenreSchema = v.strictObject({
  /** From 768, beside the name: "Width follows the number of series (√)…" */
  note: v.string(),
  /** The packed rows (`packMasonry`): a phone's 326 wide, and 1216 from 768 */
  rows: v.strictObject({
    phone: v.array(v.array(AppHubMasonryTileSchema)),
    wide: v.array(v.array(AppHubMasonryTileSchema)),
  }),
  tiles: v.array(AppDiscoverTileSchema),
});

/**
 * One of the hub's sections, in the web's order (`discover/page.tsx`): its
 * name and line, then the payload of its `kind` (the others null). `failed`:
 * its read failed; the app draws the failed section in its place.
 */
export const AppHubSectionSchema = v.strictObject({
  cards: v.nullable(v.array(AppGoDeeperCardSchema)),
  decade: v.nullable(AppHubDecadeSchema),
  description: AppPerWidthSchema,
  /** Before the line (the two rows' `rule`); null for none */
  descriptionIcon: v.nullable(AppIconSchema),
  duration: v.nullable(v.array(AppHubDurationCellSchema)),
  failed: v.boolean(),
  genre: v.nullable(AppHubGenreSchema),
  id: v.string(),
  kind: v.picklist([
    'decade',
    'duration',
    'favourites',
    'genre',
    'go-deeper',
    'network',
    'theme',
    'where',
  ]),
  network: v.nullable(AppHubNetworkSchema),
  /** The all-time favourites, ranked in order (1 first) */
  shows: v.nullable(v.array(AppDiscoverShowSchema)),
  /** Theme's doors: the first the big one */
  tiles: v.nullable(v.array(AppDiscoverTileSchema)),
  title: v.string(),
  where: v.nullable(v.array(AppHubWhereHalfSchema)),
});

/**
 * `GET /api/app/discover?region=GB`: the hub as the web draws it, the same
 * for everyone in a region: the name, its line, the region's line and the
 * day the rows were picked, then the sections
 */
export const AppDiscoverSchema = v.strictObject({
  /** "Streaming in the United Kingdom", for `?region` (the device's) */
  region: v.string(),
  sections: v.array(AppHubSectionSchema),
  subtitle: v.string(),
  title: v.string(),
  /** "Updated Dec 10"; '' when the day's rows couldn't be read */
  updated: v.string(),
});

export type AppDiscover = v.InferOutput<typeof AppDiscoverSchema>;

/**
 * One item of a landing's meta line, worded per width: `text.phone` ''
 * where a phone leaves it out ("Mostly in English"), or words it its own
 * way ("With Drama, Mystery" for "Often with Drama and Mystery")
 */
export const AppLandingMetaItemSchema = v.strictObject({
  icon: AppIconSchema,
  text: AppPerWidthSchema,
});

/**
 * A series in a landing's row, switch or grid: a length's grid writes its
 * runtime under the title ("7h 39m"; '' everywhere else, and when unknown)
 */
export const AppLandingShowSchema = v.strictObject({
  ...AppDiscoverShowSchema.entries,
  runtime: v.string(),
});

/**
 * A network's logo as its landing's title: drawn white (`silhouette`, else
 * on a light chip) unless `keepColours` (Netflix red), which the web draws
 * 64 tall in the 72 box from 768 (the others fill it)
 */
const AppLandingLogoSchema = v.strictObject({
  ...AppWordmarkSchema.entries,
  keepColours: v.boolean(),
});

/** A landing hero's recommendation tile (Theme, Network): the web's `Spotlight` */
export const AppLandingSpotlightSchema = v.strictObject({
  backdrop: v.string(),
  id: v.number(),
  /** "Start here", "Returning Tue Nov 17" */
  kicker: v.string(),
  /** The title treatment's URL, '' without one (the title is written) */
  logo: v.string(),
  logoRatio: v.nullable(v.number()),
  /** Year, seasons, genre: drawn from 768 only */
  meta: v.array(AppMetaItemSchema),
  /** One line built from the data */
  reason: v.string(),
  /** "4 seasons", "9 episodes": the Watchlist / Seen it control's Finished; '' when unknown */
  seasons: v.string(),
  title: v.string(),
});

/** The script switch's scripts: the titles as written, romanised, in English */
const AppScriptSchema = v.picklist(['english', 'native', 'romanized']);

/** A language landing's script switch (`ScriptSwitch`), under the hero's meta */
const AppScriptSwitchSchema = v.strictObject({
  /** The group's name: "Show titles in" */
  label: v.string(),
  tabs: v.array(
    v.strictObject({
      key: AppScriptSchema,
      /** "日本語", "Rōmaji", "English" */
      label: v.string(),
      /** The label's BCP 47 language ("ja", "ja-Latn"); '' for English */
      lang: v.string(),
    }),
  ),
});

export const AppLandingHeroSchema = v.strictObject({
  chips: v.array(AppLandingChipSchema),
  /** Over the chips, from 768 only ("Often tagged with"); '' for none */
  chipsHeading: v.string(),
  /** The kind, plural ("Genres"); '' on a kind with no index */
  crumb: v.string(),
  /**
   * The hub section the crumb opens when it isn't an index (`duration`:
   * Discover's Duration section, the web's `/discover#duration`); '' else
   */
  crumbHub: v.string(),
  /** The kind's index the crumb opens; null when it's plain text */
  crumbTarget: v.nullable(AppLandingTargetSchema),
  /** The facts' figures under captions ("Seasons on average": "3.4") */
  facts: v.array(v.strictObject({ caption: v.string(), value: v.string() })),
  /** The kind's one line about it */
  line: AppPerWidthSchema,
  /** A network's logo in its name's place; null otherwise */
  logo: v.nullable(AppLandingLogoSchema),
  meta: v.array(AppLandingMetaItemSchema),
  /**
   * A country's name in its own language beside the title (대한민국, `lang`
   * "ko"): its own line on a phone, inline from 768; null when it's the
   * English name
   */
  nativeName: v.nullable(
    v.strictObject({ lang: v.string(), text: v.string() }),
  ),
  /** A language's script switch; null for one written in Latin letters only */
  scripts: v.nullable(AppScriptSwitchSchema),
  /** The hero's tile; null for none (a theme with no rated series), or when it didn't load */
  spotlight: v.nullable(AppLandingSpotlightSchema),
  /** The tile didn't load: the web's failed card in its place (`ThemeHero`, `NetworkSpotlight`) */
  spotlightFailed: v.boolean(),
  title: v.string(),
  /** The title's BCP 47 language where it isn't English (a language's own name: "ja"); '' else */
  titleLang: v.string(),
});

/** One of Where to start's picks: its kicker ("A weekend"), the series, its facts and why */
export const AppStartPickSchema = v.strictObject({
  kicker: v.string(),
  meta: v.array(AppLandingMetaItemSchema),
  show: AppDiscoverShowSchema,
  /** The line under the facts ("4 episodes, 4h 8m in all") */
  why: v.string(),
});

/** A ranked list's line: its place, the series, its year and network */
export const AppRankedItemSchema = v.strictObject({
  id: v.number(),
  network: v.string(),
  rank: v.number(),
  title: v.string(),
  year: v.string(),
});

/**
 * One series of a decade's landscape (`DecadeLandscape`), most rated
 * first. From 768 a treemap tile at `cell` (percent of the map: the
 * column's width by 560; the tile sits 4 inside it, so tiles stay 8
 * apart), its votes line under the title only where `cell.votesLine`; a
 * tap selects it for the card under the map (`kicker`, the title, `meta`,
 * `reason`, the Watchlist / Seen it control). A phone's ranked list draws
 * its title, a bar `bar` percent of the first's and `votes`, and opens the
 * same card as a sheet.
 */
export const AppLandscapeItemSchema = v.strictObject({
  backdrop: v.string(),
  bar: v.number(),
  cell: v.strictObject({
    height: v.number(),
    left: v.number(),
    top: v.number(),
    votesLine: v.boolean(),
    width: v.number(),
  }),
  id: v.number(),
  /** "Most rated of the decade", "Number 4 by attention" */
  kicker: v.string(),
  /** Year, network, seasons */
  meta: v.array(AppMetaItemSchema),
  reason: v.string(),
  /** "8 seasons": the control's Finished; '' when unknown */
  seasons: v.string(),
  title: v.string(),
  /** "24,000": the list's count; a tile writes "24,000 votes" */
  votes: v.string(),
});

/** One script's lines on a title card: the title, the other title under it, each with its BCP 47 language */
const AppTitleCardLinesSchema = v.strictObject({
  lang: v.string(),
  other: v.string(),
  otherLang: v.string(),
  title: v.string(),
});

/**
 * A language's title-wall card (`TitleCard`): a 4pt rule in `colour` over
 * the top, the pressed script's lines (the first tab's until one is
 * pressed), then `meta` at the foot
 */
export const AppTitleCardSchema = v.strictObject({
  colour: v.string(),
  id: v.number(),
  meta: v.array(AppLandingMetaItemSchema),
  titles: v.strictObject({
    english: AppTitleCardLinesSchema,
    native: AppTitleCardLinesSchema,
    romanized: AppTitleCardLinesSchema,
  }),
});

/**
 * A row below a switch, as the web plans it (`neverRepeat`): it never
 * draws a series that a switch above draws with its pressed tab (its
 * first until one is pressed). For the pressed tab of each `switch` (a
 * section id above), leave out the `ids` of its entry in `drops`, then
 * draw the first `limit` of `candidates`; under three, the row steps
 * aside until another tab is pressed. `shows` is that for the first tabs.
 */
const AppNeverRepeatSchema = v.strictObject({
  candidates: v.array(AppLandingShowSchema),
  drops: v.array(
    v.strictObject({
      ids: v.array(v.number()),
      switch: v.string(),
      tab: v.string(),
    }),
  ),
  limit: v.number(),
});

/**
 * A landing's section, in the web's order: a poster row (`row`), a row
 * with a switch (`switch`: `tabs`, labelled `switchLabel`), Where to start
 * (`start`: `picks`), a numbered list (`ranked`), a grid of posters
 * (`grid`, a length's, read on from `nextCursor`), a decade's landscape
 * (`landscape`) or a language's title wall (`wall`: `cards`, two across,
 * four from 768). Every poster section already leaves out the series a
 * section above it shows (the web's never-repeat), and one the web steps
 * aside (too few posters) isn't sent; a row below a switch is sent while
 * any tab leaves it enough, so its `shows` may be too few until another
 * tab is pressed (`neverRepeat`). `failed`: its read failed; the app draws
 * the failed section in its place. The subtitle and its icon are drawn
 * from 768 only.
 */
export const AppLandingSectionSchema = v.strictObject({
  cards: v.array(AppTitleCardSchema),
  failed: v.boolean(),
  /** The subtitle's icon; null without one */
  icon: v.nullable(AppIconSchema),
  id: v.string(),
  kind: v.picklist([
    'grid',
    'landscape',
    'ranked',
    'row',
    'start',
    'switch',
    'wall',
  ]),
  landscape: v.array(AppLandscapeItemSchema),
  /** A row below a switch: how a pressed tab changes it; null otherwise */
  neverRepeat: v.nullable(AppNeverRepeatSchema),
  /** A grid's next page (`GET …/more?cursor=`); null on its last */
  nextCursor: v.nullable(v.string()),
  picks: v.array(AppStartPickSchema),
  ranked: v.array(AppRankedItemSchema),
  shows: v.array(AppLandingShowSchema),
  subtitle: v.string(),
  switchLabel: v.string(),
  tabs: v.array(
    v.strictObject({
      key: v.string(),
      name: v.string(),
      shows: v.array(AppLandingShowSchema),
    }),
  ),
  /** A grid's and a landscape's is only their label (the web draws no heading) */
  title: AppPerWidthSchema,
});

/**
 * A genre hero's glow (`LandingHero`), from 768 only: one radial gradient
 * in `colour`, `strength` opaque at its centre and gone `fade` percent of
 * the way out, an ellipse `width` × `height` percent of its box centred
 * `x`/`y` percent from the box's top left. The box: the window's width,
 * from 80 above the hero (under the header) to the hero's foot, scrolling
 * with the page.
 */
const AppGlowSchema = v.strictObject({
  colour: v.string(),
  fade: v.number(),
  height: v.number(),
  strength: v.number(),
  width: v.number(),
  x: v.number(),
  y: v.number(),
});

/** An ellipse `width` × `height` pt, centred `x` percent across the top edge */
const AppWashEllipseSchema = v.strictObject({
  height: v.number(),
  width: v.number(),
  x: v.number(),
});

/**
 * A network's wash behind its hero (`NetworkWash`): one radial gradient in
 * `colour`, `strength` opaque at its centre and gone `fade` percent of the
 * way out, behind everything, from the page's top edge (under the header)
 * 1000 down, the window's width, scrolling with the page. A phone's
 * ellipse and the wider one.
 */
const AppWashSchema = v.strictObject({
  colour: v.string(),
  fade: v.number(),
  phone: AppWashEllipseSchema,
  strength: v.number(),
  wide: AppWashEllipseSchema,
});

/**
 * One window of a country's dot map: `cols` × `rows` cells `pitch` apart,
 * a dot centred at (col × pitch + pitch / 2, row × pitch + pitch / 2).
 * `cells` is base64 of the cells, row by row (cell i is at col i % cols,
 * row ⌊i / cols⌋), each 0 sea (no dot), 1 another country's land or 2 this
 * country, run-length encoded: per run its value (one byte), then its
 * length as an unsigned LEB128 varint (seven bits a byte, the lowest
 * first, the top bit set on every byte but the last). The runs fill the
 * window exactly.
 */
const AppDotMapWindowSchema = v.strictObject({
  cells: v.string(),
  cols: v.number(),
  pitch: v.number(),
  rows: v.number(),
});

/**
 * A country's dot map (`CountryDotMap`): the whole world in a window with
 * the country lit, a phone's window and the wider one
 */
const AppDotMapSchema = v.strictObject({
  phone: AppDotMapWindowSchema,
  wide: AppDotMapWindowSchema,
});

/**
 * `GET /api/app/discover/[kind]/[slug]`: a landing, the same for everyone:
 * its ground colour and what it draws on it (a genre's glow, a network's
 * wash, a country's dot map; null for the others), its hero, its sections
 * and the card it ends on
 */
export const AppLandingSchema = v.strictObject({
  dotMap: v.nullable(AppDotMapSchema),
  end: v.strictObject({ line: v.string(), title: AppPerWidthSchema }),
  glow: v.nullable(AppGlowSchema),
  /** `#rrggbb`: the page's ground */
  ground: v.string(),
  hero: AppLandingHeroSchema,
  kind: AppLandingKindSchema,
  sections: v.array(AppLandingSectionSchema),
  slug: v.string(),
  wash: v.nullable(AppWashSchema),
});

export type AppLanding = v.InferOutput<typeof AppLandingSchema>;

/**
 * `GET /api/app/discover/duration/[slug]/more?cursor=2`: a length's grid
 * read on: the next page of its series and the cursor after it (null on
 * the last)
 */
export const AppLandingMoreSchema = v.strictObject({
  nextCursor: v.nullable(v.string()),
  shows: v.array(AppLandingShowSchema),
});

export type AppLandingMore = v.InferOutput<typeof AppLandingMoreSchema>;

/**
 * `GET /api/app/discover/[kind]`: a kind's index (`/country`): its name,
 * how many, a chip per landing A to Z (decades oldest first) and its end
 * card. `failed`: the list couldn't be read, no chips.
 */
export const AppLandingIndexSchema = v.strictObject({
  chips: v.array(AppLandingChipSchema),
  end: v.strictObject({ line: v.string(), title: v.string() }),
  failed: v.boolean(),
  /** `#rrggbb`: every index's ground */
  ground: v.string(),
  kind: AppLandingKindSchema,
  meta: v.nullable(AppMetaItemSchema),
  title: v.string(),
});

export type AppLandingIndex = v.InferOutput<typeof AppLandingIndexSchema>;
