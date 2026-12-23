/**
 * The version of Home's day builds (One season in stills, What's on and What
 * to binge): part of the API's cache key (`home:stills:v…`), of the web's
 * request URL (`?v=`) and of the web's cached loader, so a change in what a day
 * draws reaches past every layer at once: the API's stored build, the CDN's
 * week-long copy, and a `use cache` entry a dev server kept. Bump it whenever
 * a day's build would come out differently for the same date.
 */
export const HOME_BUILDS_VERSION = 24;
