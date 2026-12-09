import type { AppLanding } from '@tvseri.es/schemas';

import type { AppLandingSection } from '../types';

/**
 * A kind's landing as its builder reads it: the answer's parts (sections a
 * kind steps aside are null) and whether a read behind it failed, so the
 * answer only lives the outage life
 */
export type LandingParts = Readonly<{
  degraded: boolean;
  /** the end card's title (the phone's, where the web words it twice) */
  end: string;
  ground: string;
  hero: AppLanding['hero'];
  sections: ReadonlyArray<AppLandingSection | null>;
}>;
