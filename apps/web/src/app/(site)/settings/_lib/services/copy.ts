import type { ConnectedService } from './types';

type Copy = ConnectedService['copy'];

/**
 * What every service's card says alike, in its own name. A service spreads
 * it and overrides only where it says something else (`syncFailed` at both
 * levels, as it's a record).
 */
export const standardCopy = (name: string) =>
  ({
    activityHeading: 'Last watched',
    // the key words first: a phone's one line cuts the end
    signedOutStatus: 'Signed out · reconnect',
    syncFailed: {
      changed: `${name} changed how it lists your viewing, so the sync stopped. Nothing to do on your side: it picks up once that’s fixed.`,
      // Shown after the third refusal; the run's checkpoint stays for the next
      'rate-limited': `${name} is busy or limiting reads for now, so the sync paused. The next one picks up where it stopped.`,
      'signed-out': `${name} signed this connection out. Connect again through the extension.`,
    },
    unavailable: `${name} connects through the tvseri.es extension for Chrome on a computer.`,
  }) satisfies Partial<Copy>;

/** `profile-changed`, for a service whose sync keeps to the linked profile */
export const profileChanged = (name: string, site: string) =>
  `${name} is on a different profile than the one you connected, so the sync stopped rather than mix in someone else’s viewing. Switch back to it on ${site}, or connect again from the profile you want.`;
