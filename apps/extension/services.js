// The services, by the id the site's routes use. A new service is an entry
// here plus its host permissions in the manifest. `sessionCookie` only
// keeps the signed-out error honest: the link route test-reads the jar
// anyway. A service with `storageOrigin` keeps its sign-in in that site's
// own storage instead of cookies: it's renewed in one of its tabs. A
// `manualSync` one syncs only when the member presses Sync now on tvseri.es,
// its session handed over each time. Logos are
// the site's (apps/web/src/components/brand/logos), on the app icon's own
// ground (`ground`, the site's `APP_TILES`), sized by their `shape` as the
// site's tiles are (a wordmark by its width; a test checks both).
export const SERVICES = {
  appletv: {
    cookieDomain: 'tv.apple.com',
    ground: 'linear-gradient(180deg, #313131, #151515)',
    logo: 'icons/services/appletv.svg',
    name: 'Apple TV+',
    sessionCookie: 'media-user-token',
    shape: 'mark',
    shortName: 'Apple TV+',
    site: 'tv.apple.com',
  },
  bbc: {
    cookieDomain: 'bbc.co.uk',
    ground: '#000000',
    logo: 'icons/services/bbc.svg',
    name: 'BBC iPlayer',
    sessionCookie: 'ckns_id',
    shape: 'mark',
    shortName: 'BBC',
    site: 'bbc.co.uk/iplayer',
  },
  disney: {
    ground:
      'linear-gradient(180deg, #042437, #08485a 50%, #0a8698 85%, #0ca7b7)',
    logo: 'icons/services/disney.svg',
    // Synced only when the member presses Sync now on tvseri.es (the site's
    // MANUAL_SYNC_SERVICES; a test checks): its server can't renew it
    manualSync: true,
    name: 'Disney+',
    // Disney's token service refuses tvseri.es's servers, so the sign-in is
    // renewed here, in a disneyplus.com tab, as the web app renews it: its
    // public client key (it names the app, not the viewer: no secret) and
    // the headers its page sends. Only the access token it gets leaves
    renewal: {
      clientKey:
        'ZGlzbmV5JmJyb3dzZXImMS4wLjA.Cu56AgSfBTDag5NiRA81oLHkDZfu5L3CKadnefEAY84',
      headers: {
        'x-application-version': 'b911b2b2',
        'x-bamsdk-client-id': 'disney-svod-3d9324fc',
        'x-bamsdk-platform': 'javascript/macosx/chrome',
        'x-bamsdk-platform-id': 'browser',
        'x-bamsdk-version': 'b911b2b2-disneyplus-nsx',
        'x-disney-identity-client-id': 'DTCI-DISNEYPLUS.WEB',
        'x-dss-edge-accept': 'vnd.dss.edge+json; version=2',
      },
      url: 'https://disney.api.edge.bamgrid.com/graph/v1/device/graphql',
    },
    shape: 'wordmark',
    shortName: 'Disney+',
    site: 'disneyplus.com',
    // The client id it renews with (x-bamsdk-client-id): the site keys its
    // storage by it, and older clients' keys may linger
    storageClientId: 'disney-svod-3d9324fc',
    storageOrigin: 'https://www.disneyplus.com',
  },
  // The session cookie lives on the API's own domain, not the site's
  hbomax: {
    cookieDomain: 'api.hbomax.com',
    ground: '#000000',
    logo: 'icons/services/hbomax.svg',
    name: 'HBO Max',
    sessionCookie: 'st',
    shape: 'mark',
    shortName: 'HBO Max',
    site: 'hbomax.com',
  },
  netflix: {
    cookieDomain: 'netflix.com',
    ground: '#141414',
    logo: 'icons/services/netflix.svg',
    name: 'Netflix',
    sessionCookie: 'NetflixId',
    shape: 'mark',
    shortName: 'Netflix',
    site: 'netflix.com',
  },
  // Its session cookies are host-only on www, and not Secure: the manifest
  // asks for http too, or Chrome never hands them over
  paramount: {
    cookieDomain: 'www.paramountplus.com',
    ground: '#0064ff',
    logo: 'icons/services/paramount.svg',
    name: 'Paramount+',
    sessionCookie: 'CBS_COM',
    shape: 'mark',
    shortName: 'Paramount+',
    site: 'paramountplus.com',
  },
  prime: {
    cookieDomain: 'primevideo.com',
    ground: '#0578ff',
    logo: 'icons/services/prime.svg',
    name: 'Prime Video',
    sessionCookie: 'session-token',
    shape: 'wordmark',
    shortName: 'Prime Video',
    site: 'primevideo.com',
  },
};

/**
 * The order the popup lists them in: the site's (most used first, as
 * Connected apps does). Not the object's keys: those stay sorted
 */
export const SERVICE_IDS = [
  'netflix',
  'prime',
  'disney',
  'hbomax',
  'paramount',
  'appletv',
  'bbc',
];

/** The site's link route for a service */
export const linkPath = (service) => `/api/connections/${service}/link`;

/** The site's check of a code, before Continue: whose account it links to */
export const checkPath = (service) => `${linkPath(service)}/check`;

/** The signed-in member's services, read with the site's cookie */
export const CONNECTIONS_PATH = '/settings/connections';
