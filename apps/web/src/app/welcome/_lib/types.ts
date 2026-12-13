import type { AppWelcome, WatchProvider } from '@tvseri.es/schemas';

import type { WelcomeDevice } from '../_data/loadWelcome';

/**
 * What the page hands the client: the welcome's words and the member's
 * starting point, never the session (the token stays on the server)
 */
export type WelcomeView = Readonly<{
  /** The visitor's country from the geo header; null without one */
  detected: string | null;
  device: WelcomeDevice;
  /** The member's own services, in their order */
  picked: ReadonlyArray<WatchProvider>;
  /** The region's services, in TMDB's order */
  providers: ReadonlyArray<WatchProvider>;
  region: string;
  /** The profile as saved: the username step keeps the name as it is */
  saved: Readonly<{ name: string; username: string }>;
  welcome: AppWelcome;
}>;
