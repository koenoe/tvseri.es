export { API_METRICS_SAMPLE_RATE } from './apiMetrics';
export { IOS_APP_ASSOCIATION, STAY_ON_WEB } from './appLinks';
export { IOS_APP_ID, IOS_BUNDLE_ID } from './appleApp';
export { AUTH_EDGE_KEY_HEADER } from './authEdge';
export {
  ACCOUNT_DELETING_DESCRIPTION,
  APPLE_REFUSED_DESCRIPTION,
  type AuthNotice,
  authNoticeFor,
  GOOGLE_UNVERIFIED_DESCRIPTION,
  isAuthNotice,
} from './authNotice';
export {
  ACCOUNT_GONE,
  ISSUER_TTL,
  REAUTH_REQUIRED,
  RECENT_SIGN_IN,
} from './authSession';
export { awsHttpOptions } from './awsHttp';
export {
  CACHE_LIFE,
  type CacheLifeProfile,
  cacheControlHeader,
} from './cacheLife';
export { CIRCLE_SNAPSHOT_TTL } from './circle';
export { DASHBOARD_ROUTES } from './dashboardRoutes';
export {
  DURATION_TILES_VERSION,
  hasEnoughPosters,
  isCappedCount,
  MIN_POSTERS,
  TMDB_COUNT_CAP,
} from './discover';
export { DURATION_TILES, type DurationTileEntry } from './durations';
export { DATA_DOWN_SCENE } from './errorScenes/dataDown';
export { FORBIDDEN_SCENE } from './errorScenes/forbidden';
export { NOT_FOUND_SCENE } from './errorScenes/notFound';
export { OFFLINE_SCENE } from './errorScenes/offline';
export { SERVER_ERROR_SCENE } from './errorScenes/serverError';
export { UPDATE_SCENE } from './errorScenes/update';
export { genreLine } from './genres';
export { HOME_BUILDS_VERSION } from './homeBuilds';
export {
  allOf,
  DISCOVER_FILTER_KEYS,
  excluding,
  genreName,
  keywordLanding,
  LANDING_SLUGS,
  LANDING_TYPES,
  type LandingFilter,
  type LandingType,
  landingFilter,
  landingPathFromDiscoverQuery,
  landingSlugForId,
  networkById,
  networkBySlug,
  themeBySlug,
} from './landings';
export { isLocalHost, isLocalHttp } from './localHost';
export {
  LOGO_MARK_PATH,
  LOGO_MARK_VIEWBOX,
  LOGO_PATH,
  LOGO_VIEWBOX,
} from './logo';
export {
  MADE_FOR_MIN_NETWORKS,
  NETWORKS,
  STREAMING_NETWORK_IDS,
} from './networks';
export { CATCHING_UP_MIN } from './overview';
export { PAGE_COLOR_VERSION } from './pageColor';
export {
  APPLE_TV_WATCH_PROVIDER,
  BBC_IPLAYER_WATCH_PROVIDER,
  DISNEY_PLUS_WATCH_PROVIDER,
  HBO_MAX_WATCH_PROVIDER,
  NETFLIX_WATCH_PROVIDER,
  PARAMOUNT_PLUS_WATCH_PROVIDER,
  PLEX_SCROBBLE_EVENT,
  PLEX_WATCH_PROVIDER,
  PRIME_VIDEO_WATCH_PROVIDER,
  SCROBBLE_PROVIDERS,
  SCROBBLE_WEBHOOK_PATH_SOURCE,
  type ScrobbleProvider,
  WEBHOOK_TOKEN_KV_PREFIX,
  WEBHOOK_TOKEN_PATTERN_SOURCE,
} from './scrobble';
export { NETWORK_SECOND_SEASON_MONTHS } from './secondSeason';
export { SIGN_IN_SCENE } from './signInScenes';
export { MAX_TMDB_ID_DIGITS, TMDB_ID_PATTERN } from './tmdbId';
export { MAX_EPISODES_PER_SERIES_MARK } from './watched';
export { WEB_VITALS_SAMPLE_RATE } from './webVitals';

/**
 * The provider tables below are keyed by `providerKeyOf` (utils): a
 * connectable service by its service ("disney", whatever TMDB names it in a
 * region: "Disney Plus", "Disney+"), any other provider by TMDB's name.
 */
export const WATCH_PROVIDER_PREDEFINED_COLOR: Readonly<Record<string, string>> =
  {
    bbc: '#FF4E98',
    disney: '#0E47BA',
    ITVX: '#102C3D',
    'Now TV': '#00818A',
    netflix: '#E50914',
    prime: '#00A8E1',
    Unknown: '#000000',
  };

export const WATCH_PROVIDER_PRIORITY: Readonly<Record<string, number>> = {
  appletv: -5,
  bbc: -10,
  netflix: 0,
  'Sky Go': 1000, // needs a Sky TV subscription, so it sorts last
};
