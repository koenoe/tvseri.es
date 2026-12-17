import type { ConnectionService } from '@tvseri.es/schemas';

import { connectedService } from './index';

/**
 * What only the native app's Connected apps needs, beside each service's web
 * card: kept out of the services the site's pages ship to the browser (+2.3
 * KB gzip on Connected apps, 16 Dec). Read by the app's answer alone.
 */
export type AppService = Readonly<{
  /**
   * The app's words where they differ: its Connect opens the service's
   * sign-in in the app itself, so there's no extension to add and the
   * member presses Done once on the right profile
   */
  app: Readonly<{
    /** Above the connected body once the service signed the session out */
    reconnect: string;
    /** The setup steps while not connected */
    steps: ReadonlyArray<string>;
    /**
     * The sync row's failures that send the web's member to the extension
     * or the service's site: in the app, Connect again signs in afresh
     */
    syncFailed: Readonly<
      Partial<Record<'profile-changed' | 'signed-out', string>>
    >;
  }>;
  /**
   * The brand's colours as values, for a client that draws them itself:
   * the web card's `surface` and `pill`, held alike by a test
   */
  colours: Readonly<{
    /** `--card-brand`: the dot, edges and the connected tint */
    brand: string;
    /** `--card-ground`: the connected panel's ground */
    ground: string;
    /** The connected pill's fill and its words */
    pill: Readonly<{ fill: string; ink: string }>;
  }>;
}>;

/**
 * The app's card, in its own name: its Connect opens the sign-in itself,
 * and the link is made when the member presses Done, on the profile they
 * picked (`profiles`), as the extension's Continue
 */
const appCopy = (
  name: string,
  {
    last,
    profiles,
  }: Readonly<{
    /** What happens after: the web's last step, where it names no extension */
    last: string;
    profiles: boolean;
  }>,
): AppService['app'] => ({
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
  syncFailed: {
    'signed-out': `${name} signed this connection out. Press Connect again and sign in.`,
    ...(profiles && {
      'profile-changed': `${name} is on a different profile than the one you connected, so the sync stopped rather than mix in someone else’s viewing. Press Connect again, sign in and switch to the profile you want, then press Done.`,
    }),
  },
});

/** The web card's last step, where the app's says the same */
const lastStep = (id: ConnectionService): string =>
  connectedService(id).copy.steps.at(-1) ?? '';

const APP_SERVICES: Readonly<Record<ConnectionService, AppService>> = {
  appletv: {
    app: appCopy(connectedService('appletv').name, {
      last: lastStep('appletv'),
      profiles: false,
    }),
    colours: {
      brand: '#b0b0b8',
      ground: '#18181a',
      pill: { fill: '#b0b0b8', ink: '#000000' },
    },
  },
  bbc: {
    app: appCopy(connectedService('bbc').name, {
      last: lastStep('bbc'),
      profiles: false,
    }),
    colours: {
      brand: '#ff4c98',
      ground: '#24161d',
      pill: { fill: '#ff4c98', ink: '#1f0612' },
    },
  },
  disney: {
    app: appCopy(connectedService('disney').name, {
      last: 'Disney+ syncs when you press Sync now here, and the sync starts straight away. The first one takes a few minutes longer while it looks through Disney+.',
      profiles: true,
    }),
    colours: {
      brand: '#0ca7b7',
      ground: '#131722',
      pill: { fill: '#088092', ink: '#ffffff' },
    },
  },
  hbomax: {
    app: appCopy(connectedService('hbomax').name, {
      last: lastStep('hbomax'),
      profiles: true,
    }),
    colours: {
      brand: '#ffffff',
      ground: '#18181a',
      pill: { fill: '#ffffff', ink: '#000000' },
    },
  },
  netflix: {
    app: appCopy(connectedService('netflix').name, {
      last: lastStep('netflix'),
      profiles: true,
    }),
    colours: {
      brand: '#e50914',
      ground: '#241618',
      pill: { fill: '#e50914', ink: '#ffffff' },
    },
  },
  paramount: {
    app: appCopy(connectedService('paramount').name, {
      last: lastStep('paramount'),
      profiles: true,
    }),
    colours: {
      brand: '#2a76ff',
      ground: '#131a26',
      pill: { fill: '#0064ff', ink: '#ffffff' },
    },
  },
  prime: {
    app: appCopy(connectedService('prime').name, {
      last: lastStep('prime'),
      profiles: true,
    }),
    colours: {
      brand: '#00a8e1',
      ground: '#141d22',
      pill: { fill: '#00a8e1', ink: '#00141c' },
    },
  },
};

export const appService = (id: ConnectionService): AppService =>
  APP_SERVICES[id];

/** Plex's colours as values, for the app's Plex card: `PLEX_BRAND`'s, held alike by a test */
export const PLEX_APP_COLOURS: AppService['colours'] = {
  brand: '#e5a00d',
  ground: '#1f2425',
  pill: { fill: '#e5a00d', ink: '#1d1400' },
};
