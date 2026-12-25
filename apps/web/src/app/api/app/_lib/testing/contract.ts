import path from 'node:path';

import {
  AppAttestChallengeSchema,
  AppAttestTokenSchema,
  AppConfigAnswerSchema,
  AppConnectedAppsSchema,
  AppConnectionDetailSchema,
  AppConnectionDisconnectedSchema,
  AppConnectionDismissedAllSchema,
  AppConnectionDismissedSchema,
  AppConnectionLinkReplySchema,
  AppConnectionResolvedSchema,
  AppConnectionReviewPageSchema,
  AppConnectionSyncReplySchema,
  AppCreditsSchema,
  AppDiscoverSchema,
  AppEpisodeSchema,
  AppErrorSchema,
  AppHomeMeSchema,
  AppHomeSchema,
  AppLandingIndexSchema,
  AppLandingMoreSchema,
  AppLandingSchema,
  AppMeDeletedSchema,
  AppMeSchema,
  AppNotificationsSavedSchema,
  AppNotificationsSchema,
  AppPasskeyCreationSchema,
  AppPasskeysSchema,
  AppPersonAwardsSchema,
  AppPersonMeSchema,
  AppPersonPageSchema,
  AppPersonSelfCreditsSchema,
  AppPlexDetailSchema,
  AppPlexReplySchema,
  AppPlexUrlSchema,
  AppProfileBulkResultSchema,
  AppProfileCalendarSchema,
  AppProfileCircleSchema,
  AppProfileFollowResultSchema,
  AppProfileHistorySchema,
  AppProfileLedgerSchema,
  AppProfileLibrarySchema,
  AppProfileOverviewSchema,
  AppProfileSocialPageSchema,
  AppProfileStatsSchema,
  AppProfileWatchProvidersResultSchema,
  AppScenesSchema,
  AppSearchMeSchema,
  AppSearchSchema,
  AppSeasonSchema,
  AppSeriesHistorySchema,
  AppSeriesMarkResultSchema,
  AppSeriesMeSchema,
  AppSeriesSchema,
  AppSeriesStatesSchema,
  AppSettingsCountsSchema,
  AppSettingsServicesSchema,
  AppSettingsServicesSyncSchema,
  AppUsernameCheckSchema,
  AppWelcomeHistorySchema,
  AppWelcomeSchema,
  AppWelcomeStampedSchema,
  AppWelcomeStatesSchema,
  AppWelcomeSuggestionsSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';
import { expect } from 'vitest';

/**
 * The contract the native apps decode, shared with their tests: each
 * endpoint's strict answer schema, by its folder under `contract/app`
 * (`error` holds the failed answers every endpoint shares).
 */
export const APP_CONTRACT = {
  'attest-challenge': AppAttestChallengeSchema,
  'attest-token': AppAttestTokenSchema,
  config: AppConfigAnswerSchema,
  'connection-detail': AppConnectionDetailSchema,
  'connection-review': AppConnectionReviewPageSchema,
  'connection-review-dismiss': AppConnectionDismissedSchema,
  'connection-review-dismiss-all': AppConnectionDismissedAllSchema,
  'connection-review-resolve': AppConnectionResolvedSchema,
  connections: AppConnectedAppsSchema,
  'connections-disconnect': AppConnectionDisconnectedSchema,
  'connections-link': AppConnectionLinkReplySchema,
  'connections-sync': AppConnectionSyncReplySchema,
  credits: AppCreditsSchema,
  discover: AppDiscoverSchema,
  'discover-index': AppLandingIndexSchema,
  'discover-landing': AppLandingSchema,
  'discover-landing-more': AppLandingMoreSchema,
  episode: AppEpisodeSchema,
  error: AppErrorSchema,
  home: AppHomeSchema,
  'home-me': AppHomeMeSchema,
  me: AppMeSchema,
  'me-delete': AppMeDeletedSchema,
  notifications: AppNotificationsSchema,
  'notifications-saved': AppNotificationsSavedSchema,
  'passkey-creation': AppPasskeyCreationSchema,
  passkeys: AppPasskeysSchema,
  person: AppPersonPageSchema,
  'person-awards': AppPersonAwardsSchema,
  'person-me': AppPersonMeSchema,
  'person-self-credits': AppPersonSelfCreditsSchema,
  plex: AppPlexDetailSchema,
  'plex-url': AppPlexUrlSchema,
  'plex-write': AppPlexReplySchema,
  'profile-bulk': AppProfileBulkResultSchema,
  'profile-calendar': AppProfileCalendarSchema,
  'profile-circle': AppProfileCircleSchema,
  'profile-follow': AppProfileFollowResultSchema,
  'profile-history': AppProfileHistorySchema,
  'profile-ledger': AppProfileLedgerSchema,
  'profile-library': AppProfileLibrarySchema,
  'profile-overview': AppProfileOverviewSchema,
  'profile-social': AppProfileSocialPageSchema,
  'profile-stats': AppProfileStatsSchema,
  'profile-watch-providers': AppProfileWatchProvidersResultSchema,
  scenes: AppScenesSchema,
  search: AppSearchSchema,
  'search-me': AppSearchMeSchema,
  season: AppSeasonSchema,
  series: AppSeriesSchema,
  'series-history': AppSeriesHistorySchema,
  'series-marks': AppSeriesMarkResultSchema,
  'series-me': AppSeriesMeSchema,
  'series-states': AppSeriesStatesSchema,
  'settings-counts': AppSettingsCountsSchema,
  'settings-services': AppSettingsServicesSchema,
  'settings-services-sync': AppSettingsServicesSyncSchema,
  'username-check': AppUsernameCheckSchema,
  welcome: AppWelcomeSchema,
  'welcome-history': AppWelcomeHistorySchema,
  'welcome-stamped': AppWelcomeStampedSchema,
  'welcome-states': AppWelcomeStatesSchema,
  'welcome-suggestions': AppWelcomeSuggestionsSchema,
} as const;

type AppEndpoint = keyof typeof APP_CONTRACT;

/** `contract/` at the repo root */
export const CONTRACT_DIR = path.resolve(
  import.meta.dirname,
  '../../../../../../../../contract',
);

/**
 * Parses an answer against its endpoint's strict schema, then holds it as
 * `contract/app/<endpoint>/<name>.json`, the fixture the apps' tests decode.
 * Only `vitest -u` rewrites one; a new one is written on a local run, never
 * in CI, where a missing file fails.
 */
export async function expectContract(
  endpoint: AppEndpoint,
  name: string,
  body: unknown,
): Promise<void> {
  v.parse(APP_CONTRACT[endpoint], body);
  await expect(`${JSON.stringify(body, null, 2)}\n`).toMatchFileSnapshot(
    path.join(CONTRACT_DIR, 'app', endpoint, `${name}.json`),
  );
}
