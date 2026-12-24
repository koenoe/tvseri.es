/**
 * The version of Home's day builds (What to binge, New this week, Premieres):
 * part of the API's cache keys, of the web's request URLs (`?v=`) and of the
 * web's cached loaders, so a change in what a day draws reaches past every
 * layer at once: the API's stored build, the CDN's copy, and a `use cache`
 * entry. Bump it whenever a day's build would come out differently for the
 * same date.
 */
export const HOME_BUILDS_VERSION = 26;
