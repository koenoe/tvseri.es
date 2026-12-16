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

/**
 * The app's card, in its own name: its Connect opens the sign-in itself,
 * and the link is made when the member presses Done, on the profile they
 * picked (`profiles`), as the extension's Continue
 */
export const appCopy = (
  name: string,
  {
    last,
    profiles,
  }: Readonly<{
    /** What happens after: the web's last step, where it names no extension */
    last: string;
    profiles: boolean;
  }>,
): ConnectedService['app'] => ({
  reconnect: profiles
    ? `${name} signed this connection out, so your history has stopped syncing. Press Connect again, sign in and switch to your profile, then press Done.`
    : `${name} signed this connection out, so your viewing has stopped syncing. Press Connect again, sign in, then press Done.`,
  steps: [
    `Press Connect, then sign in to ${name} in the page that opens.`,
    profiles
      ? 'Switch to the profile whose history you want here, then press Done.'
      : 'Press Done once you’re signed in.',
    last,
  ],
});
