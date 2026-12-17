import type {
  AppPlexCard,
  AppWelcome,
  ConnectionService,
  WatchProvider,
} from '@tvseri.es/schemas';

import type { WebPassCard } from '@/components/connections/pass/ServicePass';
import type { ServiceCardStatus } from '@/lib/connections/serviceCard';
import type { BroughtInTile } from '@/lib/welcome/broughtIn';
import { type HistoryFoot, historyFoot } from '@/lib/welcome/historyFoot';

import type { WelcomeDevice } from '../_data/loadWelcome';

/** One streaming service as the step draws it (`ServicePass`): a row, or its pass */
export type WelcomeConnection = Readonly<{
  /** The server's card (`loadWebPass`), as Connected apps draws it */
  card: WebPassCard;
  /** The link's scalars; null when its status didn't answer */
  status: ServiceCardStatus | null;
}>;

/** Plex's card, when its URL was made and its last scrobble (null before any) */
export type WelcomePlexCard = Readonly<{
  card: AppPlexCard;
  createdAt: string | null;
  lastReceivedAt: number | null;
}>;

export type WelcomeConnections = Readonly<{
  /** Synced series brought in across connected services (newest first, up to 12) */
  broughtIn: ReadonlyArray<BroughtInTile>;
  /** The step's foot (`historyFoot`): Skip to Home or Go to Home, and its line */
  foot: HistoryFoot;
  /**
   * Plex's card as Connected apps draws it (`plexCardAnswer`): its row, or
   * its pass once linked (every browser, no extension). Null when its
   * status didn't answer
   */
  plex: WelcomePlexCard | null;
  /** Each syncable service's card and status (desktop Chromium) */
  services: Readonly<Partial<Record<ConnectionService, WelcomeConnection>>>;
}>;

export const EMPTY_WELCOME_CONNECTIONS: WelcomeConnections = {
  broughtIn: [],
  foot: historyFoot([], false),
  plex: null,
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
