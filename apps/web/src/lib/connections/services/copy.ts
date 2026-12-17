import type { ConnectedService } from './types';

type Copy = ConnectedService['copy'];

/** A sign-out on a status line: the key words first, as a phone's one line cuts the end */
export const SIGNED_OUT_STATUS = 'Signed out · reconnect';

/**
 * What every service's card says alike, in its own name. A service spreads
 * it and overrides only where it says something else (`syncFailed` at both
 * levels, as it's a record).
 */
export const standardCopy = (name: string) =>
  ({
    activityHeading: 'Last watched',
    signedOutStatus: SIGNED_OUT_STATUS,
    syncFailed: {
      changed: `${name} changed how it lists your viewing, so the sync stopped. Nothing to do on your side: it picks up once that’s fixed.`,
      // Shown after the third refusal; the run's checkpoint stays for the next
      'rate-limited': `${name} is busy or limiting reads for now, so the sync paused. The next one picks up where it stopped.`,
      'signed-out': `${name} signed this connection out. Connect again through the extension.`,
    },
    unavailable: `${name} connects through the tvseri.es extension for Chrome on a computer.`,
  }) satisfies Partial<Copy>;

/**
 * What a service whose sync keeps to the linked profile says alike, on top
 * of `standardCopy`. The profile comes first in the steps: the link takes
 * whichever profile is open on the site when you connect. Its last step is
 * its own.
 */
export const profileCopy = (name: string, site: string, lastStep: string) => {
  const standard = standardCopy(name);
  return {
    ...standard,
    profileTitle: `${name} profile`,
    reconnect: `${name} signed this browser out, so your history has stopped syncing. On ${site}, sign in and switch to your profile, then connect again.`,
    steps: [
      `Add the tvseri.es extension to Chrome on a computer where you’re signed in to ${name}.`,
      `On ${site}, switch to the profile whose history you want here.`,
      'Press Connect and confirm in the extension.',
      lastStep,
    ],
    syncFailed: {
      ...standard.syncFailed,
      'profile-changed': `${name} is on a different profile than the one you connected, so the sync stopped rather than mix in someone else’s viewing. Switch back to it on ${site}, or connect again from the profile you want.`,
    },
    syncRunning: `Syncing your ${name} history now…`,
  } satisfies Partial<Copy>;
};
