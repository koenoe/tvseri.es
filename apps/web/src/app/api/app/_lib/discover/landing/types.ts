import type { AppLanding } from '@tvseri.es/schemas';

import type { AppLandingSection, AppPerWidth } from '../types';

/**
 * A kind's landing as its builder reads it: the answer's parts (sections a
 * kind steps aside are null; what a kind doesn't draw on its ground left
 * out) and whether a read behind it failed, so the answer only lives the
 * outage life
 */
export type LandingParts = Readonly<
  {
    degraded: boolean;
    /** the end card's title */
    end: AppPerWidth;
    ground: string;
    hero: AppLanding['hero'];
    sections: ReadonlyArray<AppLandingSection | null>;
  } & Partial<Pick<AppLanding, 'dotMap' | 'glow' | 'wash'>>
>;
