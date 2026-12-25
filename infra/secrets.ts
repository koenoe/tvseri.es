/// <reference path="../.sst/platform/config.d.ts" />

import { APPLE_UNSET } from '../packages/utils/src/apple/clientSecret';

export const googleClientId = new sst.Secret('GoogleClientId');
export const mdblistApiKey = new sst.Secret('MdblistApiKey');
export const omdbApiKey = new sst.Secret('OmdbApiKey');
export const sessionSecret = new sst.Secret('SessionSecret');
export const tmdbApiAccessToken = new sst.Secret('TmdbApiAccessToken');
export const tmdbApiKey = new sst.Secret('TmdbApiKey');

// The Sign in with Apple key (team and Services ID are plain config,
// packages/utils/src/apple/team.ts). Production's come from the repo's
// secrets (deploy.yml); each starts as a placeholder, so a stage without
// them (PR previews) deploys and Apple stays off there
// (apps/auth/src/index.ts). The issuer signs Apple's client secret with it;
// account deletion too, to revoke Apple's tokens.
export const appleKeyId = new sst.Secret('AppleKeyId', APPLE_UNSET);
/** The .p8 file in base64, one line (decoded by `appleKeyFrom`) */
export const applePrivateKeyBase64 = new sst.Secret(
  'ApplePrivateKeyBase64',
  APPLE_UNSET,
);

// The push key (the app's notifications, apps/api/src/lib/notify/sender.ts):
// production's comes from the repo's secrets too. While it is a placeholder
// the clock does nothing.
export const applePushKeyId = new sst.Secret('ApplePushKeyId', APPLE_UNSET);
/** The .p8 file in base64, one line (decoded by `appleKeyFrom`) */
export const applePushPrivateKeyBase64 = new sst.Secret(
  'ApplePushPrivateKeyBase64',
  APPLE_UNSET,
);

// Shared only between Vercel and the API's edge, so it never rotates on a
// timer: a rotation 401s every call until the new web build is live. Bump
// `version` to replace it by hand.
export const apiKeyRandom = new random.RandomPassword('ApiKeyRandom', {
  keepers: {
    version: '2',
  },
  length: 24,
  special: false,
});

export const apiKey = new sst.Linkable('ApiKey', {
  properties: { value: apiKeyRandom.result },
});

// Shared only between the auth router's edge function and the issuer, which
// update in the same deploy. Until both have a new value, requests only
// count as one network for the code send cap.
export const authEdgeKeyRandom = new random.RandomPassword(
  'AuthEdgeKeyRandom',
  {
    keepers: {
      version: '1',
    },
    length: 32,
    special: false,
  },
);

export const authEdgeKey = new sst.Linkable('AuthEdgeKey', {
  properties: { value: authEdgeKeyRandom.result },
});

// The web's alone: it signs App Attest challenges and the iOS app's app
// tokens (apps/web/src/app/api/app/_lib/integrity.ts). A new value only
// costs apps a refresh: a challenge lives 10 minutes, a token an hour.
// Bump `version` to replace it.
export const appTokenSecretRandom = new random.RandomPassword(
  'AppTokenSecretRandom',
  {
    keepers: {
      version: '1',
    },
    length: 48,
    special: false,
  },
);

// The auth issuer's alone: it signs the passkey sign-in's challenges
// (apps/auth/src/lib/passkeys/signIn.ts), so giving one keeps nothing. A new
// value only fails the sign-ins started in the five minutes before it.
// Bump `version` to replace it.
const passkeyChallengeKeyRandom = new random.RandomPassword(
  'PasskeyChallengeKeyRandom',
  {
    keepers: {
      version: '1',
    },
    length: 48,
    special: false,
  },
);

export const passkeyChallengeKey = new sst.Linkable('PasskeyChallengeKey', {
  properties: { value: passkeyChallengeKeyRandom.result },
});
