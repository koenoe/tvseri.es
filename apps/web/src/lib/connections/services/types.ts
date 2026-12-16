import type {
  ConnectionService,
  ConnectionSyncError,
} from '@tvseri.es/schemas';

import type { AppBrandLook } from '@/lib/connections/brand';

/**
 * Everything on a service's card that differs per service. Adding a service
 * is one of these (./index.ts) plus an entry in the extension.
 */
export type ConnectedService = AppBrandLook &
  Readonly<{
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
      /**
       * Without `profile-changed`, that error falls back to the generic
       * line; `expired` is a manual-sync service's alone
       */
      syncFailed: Readonly<
        Record<
          Exclude<
            ConnectionSyncError,
            'expired' | 'failed' | 'profile-changed'
          >,
          string
        > &
          Partial<Record<'expired' | 'profile-changed', string>>
      >;
      /** The sync row while a run reads */
      syncRunning: string;
      /** Where the extension can't run: what connecting needs instead */
      unavailable: string;
    }>;
    /**
     * The native app's words where they differ: its Connect opens the
     * service's sign-in in the app itself, so there's no extension to add
     * and the member presses Done once on the right profile
     */
    app: Readonly<{
      /** Above the connected body once the service signed the session out */
      reconnect: string;
      /** The setup steps while not connected */
      steps: ReadonlyArray<string>;
    }>;
    /**
     * The brand's colours as values, for a client that draws them itself
     * (the native app): `surface`'s and `pill`'s, held alike by a test
     */
    colours: Readonly<{
      /** `--card-brand`: the dot, edges and the connected tint */
      brand: string;
      /** `--card-ground`: the connected panel's ground */
      ground: string;
      /** The connected pill's fill and its words */
      pill: Readonly<{ fill: string; ink: string }>;
    }>;
    id: ConnectionService;
    /** Where to sign in, as the extension's popup names it */
    site: string;
  }>;
