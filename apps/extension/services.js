// The services, by the id the site's routes use. A new service is an entry
// here plus its host permissions in the manifest. `sessionCookie` only
// keeps the signed-out error honest: the link route test-reads the jar
// anyway. A service with `storageOrigin` keeps its sign-in in that site's
// own storage instead of cookies: it's read in one of its tabs. Logos are
// simple-icons (CC0), but Disney+'s (simple-icons has none): a plain mark.
export const SERVICES = {
  appletv: {
    cookieDomain: 'tv.apple.com',
    logo: 'icons/services/appletv.svg',
    name: 'Apple TV+',
    sessionCookie: 'media-user-token',
    shortName: 'Apple TV+',
    site: 'tv.apple.com',
  },
  bbc: {
    cookieDomain: 'bbc.co.uk',
    logo: 'icons/services/bbc.svg',
    name: 'BBC iPlayer',
    sessionCookie: 'ckns_id',
    shortName: 'BBC',
    site: 'bbc.co.uk/iplayer',
  },
  disney: {
    logo: 'icons/services/disney.svg',
    name: 'Disney+',
    shortName: 'Disney+',
    site: 'disneyplus.com',
    storageOrigin: 'https://www.disneyplus.com',
  },
  // The session cookie lives on the API's own domain, not the site's
  hbomax: {
    cookieDomain: 'api.hbomax.com',
    logo: 'icons/services/hbomax.svg',
    name: 'HBO Max',
    sessionCookie: 'st',
    shortName: 'HBO Max',
    site: 'hbomax.com',
  },
  netflix: {
    cookieDomain: 'netflix.com',
    logo: 'icons/services/netflix.svg',
    name: 'Netflix',
    sessionCookie: 'NetflixId',
    shortName: 'Netflix',
    site: 'netflix.com',
  },
  prime: {
    cookieDomain: 'primevideo.com',
    logo: 'icons/services/prime.svg',
    name: 'Prime Video',
    sessionCookie: 'session-token',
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
  'appletv',
  'bbc',
];

/** The site's link route for a service */
export const linkPath = (service) => `/api/connections/${service}/link`;

/** The site's check of a code, before Continue: whose account it links to */
export const checkPath = (service) => `${linkPath(service)}/check`;
