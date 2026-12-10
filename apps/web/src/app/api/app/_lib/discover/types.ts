import type {
  AppDiscoverShowSchema,
  AppDiscoverTileSchema,
  AppGoDeeperCardSchema,
  AppHubEssentialsSchema,
  AppHubSectionSchema,
  AppHubWhereHalfSchema,
  AppLandingChipSchema,
  AppLandingHeroSchema,
  AppLandingMetaItemSchema,
  AppLandingSectionSchema,
  AppLandingShowSchema,
  AppLandingSpotlightSchema,
  AppLandingTargetSchema,
  AppLandscapeItemSchema,
  AppMetaItemSchema,
  AppPerWidthSchema,
  AppRankedItemSchema,
  AppStartPickSchema,
  AppTitleCardSchema,
  AppWordmarkSchema,
} from '@tvseri.es/schemas';
import type * as v from 'valibot';

/** The contract's parts the Discover answers build, by their schemas */
export type AppLandingTarget = v.InferOutput<typeof AppLandingTargetSchema>;
export type AppDiscoverTile = v.InferOutput<typeof AppDiscoverTileSchema>;
export type AppDiscoverShow = v.InferOutput<typeof AppDiscoverShowSchema>;
export type AppGoDeeperCard = v.InferOutput<typeof AppGoDeeperCardSchema>;
export type AppHubEssentials = v.InferOutput<typeof AppHubEssentialsSchema>;
export type AppHubSection = v.InferOutput<typeof AppHubSectionSchema>;
export type AppHubWhereHalf = v.InferOutput<typeof AppHubWhereHalfSchema>;
export type AppLandingChip = v.InferOutput<typeof AppLandingChipSchema>;
export type AppLandingHero = v.InferOutput<typeof AppLandingHeroSchema>;
export type AppLandingMetaItem = v.InferOutput<typeof AppLandingMetaItemSchema>;
export type AppLandingSection = v.InferOutput<typeof AppLandingSectionSchema>;
export type AppLandingShow = v.InferOutput<typeof AppLandingShowSchema>;
export type AppLandscapeItem = v.InferOutput<typeof AppLandscapeItemSchema>;
export type AppPerWidth = v.InferOutput<typeof AppPerWidthSchema>;
export type AppLandingSpotlight = v.InferOutput<
  typeof AppLandingSpotlightSchema
>;
export type AppMetaItem = v.InferOutput<typeof AppMetaItemSchema>;
export type AppRankedItem = v.InferOutput<typeof AppRankedItemSchema>;
export type AppStartPick = v.InferOutput<typeof AppStartPickSchema>;
export type AppTitleCard = v.InferOutput<typeof AppTitleCardSchema>;
export type AppWordmark = v.InferOutput<typeof AppWordmarkSchema>;
