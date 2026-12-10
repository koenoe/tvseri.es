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

/**
 * One of Discover's tiles (the web's `HubTileView`): a lens's grid, the
 * genres. `look` says what it draws: a backdrop (`image` at `focus`), a deck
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
 * One way into every series (Duration, Decade, Country, Language, Network,
 * Theme): its name, the web's line for it and its tiles. `failed`: its read
 * failed, no tiles.
 */
export const AppDiscoverLensSchema = v.strictObject({
  description: v.string(),
  failed: v.boolean(),
  id: AppLandingKindSchema,
  tiles: v.array(AppDiscoverTileSchema),
  title: v.string(),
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

/** Today's network Essentials: the network, its logo, the "All" link */
export const AppEssentialsSchema = v.strictObject({
  /** "All 1,234 series" */
  all: v.string(),
  logo: v.nullable(AppWordmarkSchema),
  name: v.string(),
  target: AppLandingTargetSchema,
});

/**
 * A section under the lenses, in the web's order: today's Essentials, the
 * all-time favourites (numbered by their place), Go deeper, the genres.
 * `failed`: its read failed; the app draws the failed section in its place.
 */
export const AppDiscoverSectionSchema = v.strictObject({
  cards: v.array(AppGoDeeperCardSchema),
  essentials: v.nullable(AppEssentialsSchema),
  failed: v.boolean(),
  id: v.string(),
  kind: v.picklist(['essentials', 'favourites', 'genre', 'go-deeper']),
  shows: v.array(AppDiscoverShowSchema),
  subtitle: v.string(),
  tiles: v.array(AppDiscoverTileSchema),
  title: v.string(),
});

/** `GET /api/app/discover`: the hub, the same for everyone */
export const AppDiscoverSchema = v.strictObject({
  lenses: v.array(AppDiscoverLensSchema),
  sections: v.array(AppDiscoverSectionSchema),
  subtitle: v.string(),
  title: v.string(),
});

export type AppDiscover = v.InferOutput<typeof AppDiscoverSchema>;

/** A landing hero's recommendation tile (Theme, Network): the web's `Spotlight` */
export const AppLandingSpotlightSchema = v.strictObject({
  backdrop: v.string(),
  id: v.number(),
  /** "Start here", "Returning Tue Nov 17" */
  kicker: v.string(),
  /** The title treatment's URL, '' without one (the title is written) */
  logo: v.string(),
  logoRatio: v.nullable(v.number()),
  meta: v.array(AppMetaItemSchema),
  /** One line built from the data */
  reason: v.string(),
  title: v.string(),
});

/** A landing's link chip: a theme, a sub-genre */
export const AppLandingChipSchema = v.strictObject({
  label: v.string(),
  target: AppLandingTargetSchema,
});

export const AppLandingHeroSchema = v.strictObject({
  chips: v.array(AppLandingChipSchema),
  /** Over the chips ("Themes nearby"); '' for none */
  chipsHeading: v.string(),
  /** The kind, plural ("Genres"); '' on a kind with no index */
  crumb: v.string(),
  /** The kind's index the crumb opens; null when it's plain text */
  crumbTarget: v.nullable(AppLandingTargetSchema),
  /** The facts' figures under captions ("Seasons on average": "3.4") */
  facts: v.array(v.strictObject({ caption: v.string(), value: v.string() })),
  /** The kind's one line about it */
  line: v.string(),
  /** A network's logo beside its name; null otherwise */
  logo: v.nullable(AppWordmarkSchema),
  meta: v.array(AppMetaItemSchema),
  spotlight: v.nullable(AppLandingSpotlightSchema),
  title: v.string(),
});

/** One of Where to start's picks: its kicker ("A weekend"), the series, its facts */
export const AppStartPickSchema = v.strictObject({
  kicker: v.string(),
  meta: v.array(AppMetaItemSchema),
  show: AppDiscoverShowSchema,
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
 * A landing's section, in the web's order: a poster row (`row`), a row
 * with a switch (`switch`: `tabs`, labelled `switchLabel`), Where to start
 * (`start`: `picks`), a numbered list (`ranked`) or a grid of posters
 * (`grid`, a Duration landing's). Every poster section already leaves out
 * the series a section above it shows (the web's never-repeat), and one
 * the web steps aside (too few posters) isn't sent. `failed`: its read
 * failed; the app draws the failed section in its place.
 */
export const AppLandingSectionSchema = v.strictObject({
  failed: v.boolean(),
  /** The subtitle's icon; null without one */
  icon: v.nullable(AppIconSchema),
  id: v.string(),
  kind: v.picklist(['grid', 'ranked', 'row', 'start', 'switch']),
  picks: v.array(AppStartPickSchema),
  ranked: v.array(AppRankedItemSchema),
  shows: v.array(AppDiscoverShowSchema),
  subtitle: v.string(),
  switchLabel: v.string(),
  tabs: v.array(
    v.strictObject({
      key: v.string(),
      name: v.string(),
      shows: v.array(AppDiscoverShowSchema),
    }),
  ),
  title: v.string(),
});

/**
 * `GET /api/app/discover/[kind]/[slug]`: a landing, the same for everyone:
 * its ground colour, its hero, its sections and the card it ends on
 */
export const AppLandingSchema = v.strictObject({
  end: v.strictObject({ line: v.string(), title: v.string() }),
  /** `#rrggbb`: the page's ground */
  ground: v.string(),
  hero: AppLandingHeroSchema,
  kind: AppLandingKindSchema,
  sections: v.array(AppLandingSectionSchema),
  slug: v.string(),
});

export type AppLanding = v.InferOutput<typeof AppLandingSchema>;

/**
 * `GET /api/app/discover/[kind]`: a kind's index (`/country`): its name,
 * how many, a chip per landing A to Z (decades oldest first) and its end
 * card. `failed`: the list couldn't be read, no chips.
 */
export const AppLandingIndexSchema = v.strictObject({
  chips: v.array(AppLandingChipSchema),
  end: v.strictObject({ line: v.string(), title: v.string() }),
  failed: v.boolean(),
  kind: AppLandingKindSchema,
  meta: v.nullable(AppMetaItemSchema),
  title: v.string(),
});

export type AppLandingIndex = v.InferOutput<typeof AppLandingIndexSchema>;
