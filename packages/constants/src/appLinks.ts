import { IOS_APP_ID } from './appleApp';

/**
 * The fragment a web sign-in returns with. The page before it was another
 * host's (auth, Google, Apple), so iOS would take the redirect for a link
 * and leave Safari for the app. The pre-paint script drops it from the
 * address.
 */
export const STAY_ON_WEB = 'web';

/**
 * Apple's association file for the iOS app, at
 * `/.well-known/apple-app-site-association` on www (`apps/web`) and the apex
 * (`infra/apexFunction.ts`): both hosts need their own, as Apple follows no
 * redirect for it.
 *
 * - `applinks`: the links that open the app, the first match deciding. Only
 *   pages the app has; what its reader (`AppPlace` in apps/ios) can't place
 *   goes back to the browser. A phone reads this file when it installs or
 *   updates the app, then about once a week, through Apple's own cache: a
 *   page goes in here before the build that opens it.
 * - `webcredentials`: passkeys, and the sign-in sheet's https callback
 *   (`/sign-in/ios`).
 */
export const IOS_APP_ASSOCIATION = {
  applinks: {
    details: [
      {
        appIDs: [IOS_APP_ID],
        components: [
          { '#': STAY_ON_WEB, exclude: true },
          // A year's card and its preview picture
          { '/': '/u/*/stats/*/?*', exclude: true },
          // A series, its episode in the query
          { '/': '/$(digit)*' },
          { '/': '/person/$(digit)*' },
          { '/': '/u/?*' },
        ],
      },
    ],
  },
  webcredentials: { apps: [IOS_APP_ID] },
} as const;
