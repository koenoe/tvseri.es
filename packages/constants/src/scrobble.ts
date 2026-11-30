/**
 * Media servers whose scrobble webhooks are accepted. The API Router's edge
 * function only lets webhook calls through for these (`infra/apiEdgeInjection.ts`), and
 * the API has one payload adapter per provider (`routes/scrobble.ts`).
 */
export const SCROBBLE_PROVIDERS = ['plex'] as const;

export type ScrobbleProvider = (typeof SCROBBLE_PROVIDERS)[number];

/**
 * The webhook route, called without the API key: the edge function checks the
 * token instead. Group 1 is the provider. A string because the edge function
 * is built from it.
 */
export const SCROBBLE_WEBHOOK_PATH_SOURCE = `^\\/scrobble\\/provider\\/(${SCROBBLE_PROVIDERS.join('|')})$`;

/** A webhook token: 12 random bytes, hex encoded */
export const WEBHOOK_TOKEN_PATTERN_SOURCE = '^[a-f0-9]{24}$';

/**
 * Prefix of the webhook token keys in the API Router's KeyValueStore (value:
 * the provider). SST's own keys there use a 4-hex namespace plus `:`, and SST
 * never removes keys outside its namespace.
 */
export const WEBHOOK_TOKEN_KV_PREFIX = 'wh:';

/** The Plex webhook event for a watched item; every other event is ignored */
export const PLEX_SCROBBLE_EVENT = 'media.scrobble';

/**
 * Where a Plex scrobble says it was watched. Undo of an unmark puts it back
 * on the record, so the scrobble and the restore share it.
 */
export const PLEX_WATCH_PROVIDER = {
  id: 0,
  logo: '',
  logoPath: '/vLZKlXUNDcZR7ilvfY9Wr9k80FZ.jpg',
  name: 'Plex',
} as const;

/**
 * Where a Netflix sync says it was watched: TMDB's Netflix provider, so a
 * synced episode reads like one marked by hand with Netflix picked
 */
export const NETFLIX_WATCH_PROVIDER = {
  id: 8,
  logo: '',
  logoPath: '/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg',
  name: 'Netflix',
} as const;

/**
 * Where an Apple TV+ sync says it was watched: TMDB's provider 350, which
 * TMDB names "Apple TV" since Apple's rename (the card still says Apple TV+)
 */
export const APPLE_TV_WATCH_PROVIDER = {
  id: 350,
  logo: '',
  logoPath: '/mcbz1LgtErU9p4UdbZ0rG6RTWHX.jpg',
  name: 'Apple TV',
} as const;

/** Where a BBC iPlayer sync says it was watched: TMDB's BBC iPlayer provider */
export const BBC_IPLAYER_WATCH_PROVIDER = {
  id: 38,
  logo: '',
  logoPath: '/nc8Tpsr8SqCbsTUogPDD06gGzB3.jpg',
  name: 'BBC iPlayer',
} as const;

/** Where a Prime Video sync says it was watched: TMDB's Amazon Prime Video provider */
export const PRIME_VIDEO_WATCH_PROVIDER = {
  id: 9,
  logo: '',
  logoPath: '/pvske1MyAoymrs5bguRfVqYiM9a.jpg',
  name: 'Amazon Prime Video',
} as const;

/**
 * Where a Disney+ sync says it was watched: TMDB's provider 337, which TMDB
 * names "Disney Plus" (the card says Disney+)
 */
export const DISNEY_PLUS_WATCH_PROVIDER = {
  id: 337,
  logo: '',
  logoPath: '/97yvRBw1GzX7fXprcF80er19ot.jpg',
  name: 'Disney Plus',
} as const;

/**
 * Where a Paramount+ sync says it was watched: TMDB's provider 531, which
 * TMDB names "Paramount Plus" (the card says Paramount+)
 */
export const PARAMOUNT_PLUS_WATCH_PROVIDER = {
  id: 531,
  logo: '',
  logoPath: '/h5DcR0J2EESLitnhR8xLG1QymTE.jpg',
  name: 'Paramount Plus',
} as const;

/** Where an HBO Max sync says it was watched: TMDB's HBO Max provider */
export const HBO_MAX_WATCH_PROVIDER = {
  id: 1899,
  logo: '',
  logoPath: '/jbe4gVSfRlbPTdESXhEKpornsfu.jpg',
  name: 'HBO Max',
} as const;
