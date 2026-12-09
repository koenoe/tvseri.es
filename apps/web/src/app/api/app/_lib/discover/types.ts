import type {
  AppDiscoverLensSchema,
  AppDiscoverSectionSchema,
  AppDiscoverShowSchema,
  AppDiscoverTileSchema,
  AppEssentialsSchema,
  AppGoDeeperCardSchema,
  AppLandingChipSchema,
  AppLandingHeroSchema,
  AppLandingSectionSchema,
  AppLandingSpotlightSchema,
  AppLandingTargetSchema,
  AppMetaItemSchema,
  AppRankedItemSchema,
  AppStartPickSchema,
  AppWordmarkSchema,
} from '@tvseri.es/schemas';
import type * as v from 'valibot';

/** The contract's parts the Discover answers build, by their schemas */
export type AppLandingTarget = v.InferOutput<typeof AppLandingTargetSchema>;
export type AppDiscoverTile = v.InferOutput<typeof AppDiscoverTileSchema>;
export type AppDiscoverLens = v.InferOutput<typeof AppDiscoverLensSchema>;
export type AppDiscoverSection = v.InferOutput<typeof AppDiscoverSectionSchema>;
export type AppDiscoverShow = v.InferOutput<typeof AppDiscoverShowSchema>;
export type AppEssentials = v.InferOutput<typeof AppEssentialsSchema>;
export type AppGoDeeperCard = v.InferOutput<typeof AppGoDeeperCardSchema>;
export type AppLandingChip = v.InferOutput<typeof AppLandingChipSchema>;
export type AppLandingHero = v.InferOutput<typeof AppLandingHeroSchema>;
export type AppLandingSection = v.InferOutput<typeof AppLandingSectionSchema>;
export type AppLandingSpotlight = v.InferOutput<
  typeof AppLandingSpotlightSchema
>;
export type AppMetaItem = v.InferOutput<typeof AppMetaItemSchema>;
export type AppRankedItem = v.InferOutput<typeof AppRankedItemSchema>;
export type AppStartPick = v.InferOutput<typeof AppStartPickSchema>;
export type AppWordmark = v.InferOutput<typeof AppWordmarkSchema>;
