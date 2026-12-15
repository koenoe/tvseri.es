import type {
  AppWelcome,
  ConnectionService,
  WatchProvider,
} from '@tvseri.es/schemas';

import type { PlexPanelStatus } from '@/lib/connections/plexCard';
import type { ServiceCardStatus } from '@/lib/connections/serviceCard';

import type { WelcomeDevice } from '../_data/loadWelcome';

/** One poster in Step 5's "Brought in · n" rail */
export type BroughtInTile = Readonly<{
  poster: string | null;
  seriesId: number;
  title: string;
}>;

/** What Welcome's inline ServicePanel needs for one streaming service */
export type WelcomeConnection = Readonly<{
  status: ServiceCardStatus;
  syncNow: boolean;
}>;

export type WelcomeConnections = Readonly<{
  /** Synced series brought in across connected services (newest first, up to 12) */
  broughtIn: ReadonlyArray<BroughtInTile>;
  /** Plex webhook card state (works on every browser, no extension needed) */
  plex: PlexPanelStatus | null;
  /** Webhook URL prefix up to the token for `PlexPanel` */
  plexPrefix: string;
  /** Per-service scalar status for inline ServicePanel cards */
  services: Readonly<Partial<Record<ConnectionService, WelcomeConnection>>>;
}>;

export const EMPTY_WELCOME_CONNECTIONS: WelcomeConnections = {
  broughtIn: [],
  plex: null,
  plexPrefix: '',
  services: {},
};

/**
 * What the page hands the client: the welcome's words and the member's
 * starting point, never the session (the token stays on the server)
 */
export type WelcomeView = Readonly<{
  /** Syncable services' statuses and brought-in series (Chromium only; may stream) */
  connections: WelcomeConnections | Promise<WelcomeConnections>;
  /** The visitor's country from the geo header; null without one */
  detected: string | null;
  device: WelcomeDevice;
  /**
   * Bring in your history needs nothing more, as the server says: a sync or
   * Plex connected, or setup closed for good. A connect refreshes the page,
   * so it follows the step's own connects too.
   */
  historyDone: boolean;
  /** The member's own services, in their order */
  picked: ReadonlyArray<WatchProvider>;
  /** The region's services, in TMDB's order */
  providers: ReadonlyArray<WatchProvider>;
  region: string;
  /** Where the region came from: the saved account country or the browser/geo default */
  regionFrom: 'account' | 'locale';
  /** The profile as saved: the username step keeps the name as it is */
  saved: Readonly<{ name: string; username: string }>;
  /** The site's origin (`getBaseUrl`): the client can't read it */
  siteUrl: string;
  welcome: AppWelcome;
}>;
