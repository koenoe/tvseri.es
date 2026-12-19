import type { ConnectionStatus } from '@tvseri.es/schemas';

/**
 * A service card's words that every client draws alike: the web's card
 * components and the native app's answer read them here. Small on purpose:
 * the site's card ships this module to the browser.
 */

/** Connect's label: the service by name ("Connect Netflix") */
export const connectLabel = (name: string): string => `Connect ${name}`;

/** Connect's label once the service signed the link out */
export const CONNECT_AGAIN = 'Connect again';

/**
 * A manual-sync service's fact pill (Disney+). `short` is all a phone-wide
 * header has room for; the rest is for screen readers there.
 */
export const MANUAL_SYNC_PILL = {
  short: 'Manual',
  word: 'Manual sync only',
} as const;

/** On a linked service the app can't sync itself (Disney+): where it does */
export const extensionSyncLine = (name: string): string =>
  `${name} syncs through the tvseri.es extension for Chrome on a computer.`;

/** The profile row's line: "Robin · 1,203 episodes in its history" */
export const profileLine = ({
  profileName,
  total,
}: Readonly<Pick<ConnectionStatus, 'profileName' | 'total'>>): string =>
  [
    profileName ?? 'Your profile',
    total === null
      ? null
      : `${total.toLocaleString('en-GB')} episodes in its history`,
  ]
    .filter(Boolean)
    .join(' · ');

/** Disconnect, its confirm and what it says after, in the service's name */
export const disconnectWords = (name: string) =>
  ({
    alsoRemove: `Also remove ${name} from Your services`,
    confirm: `Disconnect ${name}`,
    disconnected: `${name} disconnected: nothing more syncs`,
    label: 'Disconnect',
    removed: `${name} disconnected and removed from Your services`,
    undo: 'Undo',
    warning: `Your ${name} history stops syncing here. What’s already marked stays.`,
  }) as const;
