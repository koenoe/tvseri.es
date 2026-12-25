/** The team that signs the iOS app (public: it is in the AASA too) */
const APPLE_TEAM_ID = 'DKH28E327P';

/** The iOS app's bundle id (`TVS_BUNDLE_ID` in apps/ios/Config) */
export const IOS_BUNDLE_ID = 'es.tvseri.app';

/**
 * The iOS app's App ID, `<team>.<bundle>`: what the AASA names and what
 * App Attest hashes into every attestation and assertion (`RP ID`)
 */
export const IOS_APP_ID = `${APPLE_TEAM_ID}.${IOS_BUNDLE_ID}`;
