import type { StaticImageData } from 'next/image';

/**
 * Bundled, never from TMDB at runtime: the error pages must work when TMDB or
 * the API is down. `ground` is the colour the page and scrims fade into,
 * measured from the still's calm area. Positions: desktop frame, phone frame
 * (the top 520px).
 */
export type ErrorStill = Readonly<{
  credit: string;
  ground: string;
  id: string;
  image: StaticImageData;
  phonePosition: string;
  position: string;
  quote?: string;
}>;

export type TestCard = Readonly<{
  ground: string;
  id: string;
}>;

export type ErrorBackdrop = ErrorStill | TestCard;
