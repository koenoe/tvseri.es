import type {
  ConnectionService,
  ConnectionSyncError,
} from '@tvseri.es/schemas';

import { APP_NAMES } from '@/components/brand/appNames';

/**
 * Why a sync failed, in words the viewer can act on. Without
 * `profile-changed`, that error falls back to the generic line; `expired` is
 * a manual-sync service's alone.
 */
type SyncFailed = Readonly<
  Record<
    Exclude<ConnectionSyncError, 'expired' | 'failed' | 'profile-changed'>,
    string
  > &
    Partial<Record<'expired' | 'profile-changed', string>>
>;

/**
 * Everything on a service's card that differs per service, and where it
 * signs in. The card's look (its tile, colours, Tailwind classes) stays with
 * the web page's tiles (`settings/_lib/services`); the words are read by the
 * web's cards and, over the app's contract (`/api/app/me/connections`), by
 * the native app.
 */
export type ServiceCopy = Readonly<{
  copy: Readonly<{
    /** The live card's spotlight overline */
    activityHeading: string;
    /**
     * How far back's line for Everything, when the history isn't one list
     * the service keeps whole (Apple TV+)
     */
    everything?: string;
    /** Null for a service whose reader stores no profile (BBC iPlayer, Apple TV+) */
    profileTitle: string | null;
    /** Above the connected body once the service signed the session out */
    reconnect: string;
    /** The status line once the service signed the session out */
    signedOutStatus: string;
    /** The setup steps, while not connected or pairing */
    steps: ReadonlyArray<string>;
    syncFailed: SyncFailed;
    /** The sync row while a run reads */
    syncRunning: string;
    /** Where the extension can't run: what connecting needs instead */
    unavailable: string;
  }>;
  id: ConnectionService;
  /** Where to sign in, as the extension's popup names it */
  site: string;
  /**
   * The same for the native app, whose Connect opens the service's sign-in
   * in the app itself: no extension to add, no popup to confirm in.
   */
  app: Readonly<{
    reconnect: string;
    /** `syncFailed['signed-out']`, whose sentence on the web names the extension */
    signedOutSync: string;
    steps: ReadonlyArray<string>;
  }>;
}>;

const ADD_EXTENSION =
  'Add the tvseri.es extension to Chrome on a computer where you’re signed in to ';
const CONFIRM = 'Press Connect and confirm in the extension.';

/** The app's first step: its Connect opens the service's sign-in itself */
const signInStep = (service: string) =>
  `Press Connect, then sign in to ${service} in the page that opens.`;

/**
 * What every service's card says alike, in its own name. A service spreads
 * it and overrides only where it says something else (`syncFailed` at both
 * levels, as it's a record).
 */
const standardCopy = (name: string) =>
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
  }) satisfies Pick<
    ServiceCopy['copy'],
    'activityHeading' | 'signedOutStatus' | 'syncFailed' | 'unavailable'
  >;

/** `profile-changed`, for a service whose sync keeps to the linked profile */
const profileChanged = (name: string, site: string) =>
  `${name} is on a different profile than the one you connected, so the sync stopped rather than mix in someone else’s viewing. Switch back to it on ${site}, or connect again from the profile you want.`;

/** Signed out in a browser that has profiles: sign in, pick the right one */
const reconnectIn = (name: string, site: string) =>
  `${name} signed this browser out, so your history has stopped syncing. On ${site}, sign in and switch to your profile, then connect again.`;
/** The app's: its Connect opens the sign-in, so it only says to press it */
const reconnectAgain = (name: string) =>
  `${name} signed this connection out, so your history has stopped syncing. Press Connect again, then sign in to ${name} and switch to your profile.`;
const appReconnectIn = (name: string, site: string) =>
  `${name} signed this connection out, so your viewing has stopped syncing. Press Connect again, then sign in on ${site}.`;

const steps = (...lines: ReadonlyArray<string>) => lines;

export const SERVICE_COPY: Readonly<Record<ConnectionService, ServiceCopy>> = {
  appletv: {
    app: {
      reconnect: appReconnectIn(APP_NAMES.appletv, 'tv.apple.com'),
      signedOutSync: `${APP_NAMES.appletv} signed this connection out. Press Connect again to sign in.`,
      // The sync reads the Apple ID that's signed in: family members each
      // have their own and connect it themselves
      steps: steps(
        'Press Connect, then sign in on tv.apple.com with your own Apple ID, in the page that opens.',
        'The first sync brings in your Apple TV+ viewing with the dates you watched. After that it syncs each night, and the episodes you finish show up here.',
      ),
    },
    copy: {
      ...standardCopy(APP_NAMES.appletv),
      // Apple keeps a short recent list; older plays come from each show's
      // own page, so no window is promised
      everything:
        'Apple keeps only your recent plays in one list, so older ones are read series by series.',
      profileTitle: null,
      reconnect: `${APP_NAMES.appletv} signed this browser out, so your viewing has stopped syncing. Sign in on tv.apple.com, then connect again.`,
      steps: steps(
        `${ADD_EXTENSION}tv.apple.com with your own Apple ID.`,
        CONFIRM,
        'The first sync brings in your Apple TV+ viewing with the dates you watched. After that it syncs each night, and the episodes you finish show up here.',
      ),
      syncRunning: 'Syncing your Apple TV+ viewing now…',
    },
    id: 'appletv',
    site: 'tv.apple.com',
  },
  bbc: {
    app: {
      reconnect: appReconnectIn(APP_NAMES.bbc, 'bbc.co.uk/iplayer'),
      signedOutSync: `${APP_NAMES.bbc} signed this connection out. Press Connect again to sign in.`,
      steps: steps(
        signInStep(APP_NAMES.bbc),
        'The first sync brings in your iPlayer history with the dates you watched. After that it syncs each night, and the episodes you finish show up here.',
      ),
    },
    copy: {
      ...standardCopy(APP_NAMES.bbc),
      profileTitle: null,
      reconnect: `${APP_NAMES.bbc} signed this browser out, so your viewing has stopped syncing. Sign in on bbc.co.uk/iplayer, then connect again.`,
      // The BBC's only profiles are children's (under 13), under the adult
      // account; the sync reads whichever is active. Deliberately not asked
      // for or checked (the owner's call, 30 Nov 2026)
      steps: steps(
        `${ADD_EXTENSION}BBC iPlayer.`,
        CONFIRM,
        'The first sync brings in your iPlayer history with the dates you watched. After that it syncs each night, and the episodes you finish show up here.',
      ),
      syncRunning: 'Syncing your BBC iPlayer viewing now…',
    },
    id: 'bbc',
    site: 'bbc.co.uk/iplayer',
  },
  disney: {
    app: {
      reconnect: reconnectAgain(APP_NAMES.disney),
      signedOutSync: `${APP_NAMES.disney} signed this connection out. Press Connect again to sign in.`,
      steps: steps(
        signInStep(APP_NAMES.disney),
        'On disneyplus.com, switch to the profile whose history you want here.',
        'Disney+ syncs when you press Sync now here: you sign in to Disney+ again and the sync starts straight away. The first one takes a few minutes longer while it looks through Disney+.',
      ),
    },
    copy: {
      ...standardCopy(APP_NAMES.disney),
      profileTitle: 'Disney+ profile',
      reconnect: reconnectIn(APP_NAMES.disney, 'disneyplus.com'),
      // The profile comes first: the sync reads the profile that was open
      // on disneyplus.com when you connected. A manual-sync service: no
      // nightly sync to promise
      steps: steps(
        `${ADD_EXTENSION}Disney+.`,
        'On disneyplus.com, switch to the profile whose history you want here.',
        CONFIRM,
        'Disney+ syncs when you press Sync now here: the extension renews your Disney+ sign-in and the sync starts straight away. The first one takes a few minutes longer while it looks through Disney+.',
      ),
      syncFailed: {
        ...standardCopy(APP_NAMES.disney).syncFailed,
        expired:
          'Disney+’s sign-in ran out before this sync finished. Press Sync now to sync again: it picks up where it stopped.',
        'profile-changed': profileChanged(APP_NAMES.disney, 'disneyplus.com'),
      },
      syncRunning: 'Syncing your Disney+ history now…',
    },
    id: 'disney',
    site: 'disneyplus.com',
  },
  hbomax: {
    app: {
      reconnect: reconnectAgain(APP_NAMES.hbomax),
      signedOutSync: `${APP_NAMES.hbomax} signed this connection out. Press Connect again to sign in.`,
      steps: steps(
        signInStep(APP_NAMES.hbomax),
        'On hbomax.com, switch to the profile whose history you want here.',
        'The first sync takes a few minutes longer while it looks through HBO Max. After that, new episodes sync each night and show up here. A series you start and finish in one go can take up to a week to appear.',
      ),
    },
    copy: {
      ...standardCopy(APP_NAMES.hbomax),
      profileTitle: 'HBO Max profile',
      reconnect: reconnectIn(APP_NAMES.hbomax, 'hbomax.com'),
      // The profile comes first: the sync reads the profile that was open
      // when you connected
      steps: steps(
        `${ADD_EXTENSION}HBO Max.`,
        'On hbomax.com, switch to the profile whose history you want here.',
        CONFIRM,
        'The first sync takes a few minutes longer while it looks through HBO Max. After that, new episodes sync each night and show up here. A series you start and finish in one go can take up to a week to appear.',
      ),
      syncFailed: {
        ...standardCopy(APP_NAMES.hbomax).syncFailed,
        'profile-changed': profileChanged(APP_NAMES.hbomax, 'hbomax.com'),
      },
      syncRunning: 'Syncing your HBO Max history now…',
    },
    id: 'hbomax',
    site: 'hbomax.com',
  },
  netflix: {
    app: {
      reconnect: reconnectAgain(APP_NAMES.netflix),
      signedOutSync: `${APP_NAMES.netflix} signed this connection out. Press Connect again to sign in.`,
      steps: steps(
        signInStep(APP_NAMES.netflix),
        'On netflix.com, switch to the profile whose history you want here.',
        'Your watched episodes sync from Netflix and show up here.',
      ),
    },
    copy: {
      ...standardCopy(APP_NAMES.netflix),
      profileTitle: 'Netflix profile',
      reconnect: reconnectIn(APP_NAMES.netflix, 'netflix.com'),
      // The profile comes first, as the link takes whichever is active
      steps: steps(
        `${ADD_EXTENSION}Netflix.`,
        'On netflix.com, switch to the profile whose history you want here.',
        CONFIRM,
        'Your watched episodes sync from Netflix and show up here.',
      ),
      syncFailed: {
        ...standardCopy(APP_NAMES.netflix).syncFailed,
        changed:
          'Netflix changed its history page, so the sync stopped. Nothing to do on your side: it picks up once that’s fixed.',
        'profile-changed': profileChanged(APP_NAMES.netflix, 'netflix.com'),
      },
      syncRunning: 'Syncing your Netflix history now…',
    },
    id: 'netflix',
    site: 'netflix.com',
  },
  paramount: {
    app: {
      reconnect: reconnectAgain(APP_NAMES.paramount),
      signedOutSync: `${APP_NAMES.paramount} signed this connection out. Press Connect again to sign in.`,
      steps: steps(
        signInStep(APP_NAMES.paramount),
        'On paramountplus.com, switch to the profile whose history you want here.',
        'The first sync takes a few minutes longer while it looks through Paramount+. After that, your watched episodes sync each night and show up here.',
      ),
    },
    copy: {
      ...standardCopy(APP_NAMES.paramount),
      profileTitle: 'Paramount+ profile',
      reconnect: reconnectIn(APP_NAMES.paramount, 'paramountplus.com'),
      // The profile comes first, as the link takes whichever is active
      steps: steps(
        `${ADD_EXTENSION}Paramount+.`,
        'On paramountplus.com, switch to the profile whose history you want here.',
        CONFIRM,
        'The first sync takes a few minutes longer while it looks through Paramount+. After that, your watched episodes sync each night and show up here.',
      ),
      syncFailed: {
        ...standardCopy(APP_NAMES.paramount).syncFailed,
        'profile-changed': profileChanged(
          APP_NAMES.paramount,
          'paramountplus.com',
        ),
      },
      syncRunning: 'Syncing your Paramount+ history now…',
    },
    id: 'paramount',
    site: 'paramountplus.com',
  },
  prime: {
    app: {
      reconnect: reconnectAgain(APP_NAMES.prime),
      signedOutSync: `${APP_NAMES.prime} signed this connection out. Press Connect again to sign in.`,
      steps: steps(
        signInStep(APP_NAMES.prime),
        'On primevideo.com, switch to the profile whose history you want here.',
        'Your watched episodes sync from Prime Video and show up here.',
      ),
    },
    copy: {
      ...standardCopy(APP_NAMES.prime),
      profileTitle: 'Prime Video profile',
      reconnect: reconnectIn(APP_NAMES.prime, 'primevideo.com'),
      // The profile comes first, as the link takes whichever is active
      steps: steps(
        `${ADD_EXTENSION}Prime Video.`,
        'On primevideo.com, switch to the profile whose history you want here.',
        CONFIRM,
        'Your watched episodes sync from Prime Video and show up here.',
      ),
      syncFailed: {
        ...standardCopy(APP_NAMES.prime).syncFailed,
        changed:
          'Prime Video changed its history page, so the sync stopped. Nothing to do on your side: it picks up once that’s fixed.',
        'profile-changed': profileChanged(APP_NAMES.prime, 'primevideo.com'),
      },
      syncRunning: 'Syncing your Prime Video history now…',
    },
    id: 'prime',
    site: 'primevideo.com',
  },
};
