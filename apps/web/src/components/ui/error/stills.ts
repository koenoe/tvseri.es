import type { StaticImageData } from 'next/image';

/**
 * Bundled, never from TMDB at runtime: the error pages must work when TMDB or
 * the API is down. The exception is the 401's rotating sign-in scenes, which
 * draw the TMDB backdrop the iOS app draws (a `string`): signing in needs the
 * site up, and a still that doesn't load leaves the ground. `ground` is the
 * colour the page and scrims fade into, measured from the still's calm area.
 * Positions: desktop frame, phone frame (the top 520px).
 */
export type ErrorStill = Readonly<{
  credit: string;
  ground: string;
  id: string;
  image: StaticImageData | string;
  phonePosition: string;
  position: string;
  quote?: string;
}>;

export type TestCard = Readonly<{
  ground: string;
  id: string;
}>;

/**
 * A still the browser picks after hydration (the 401's scenes), before it
 * has: the ground alone, as the server can't know which one it will be.
 */
export type PendingStill = Readonly<{ ground: string }>;

export type ErrorBackdrop = ErrorStill | TestCard | PendingStill;
