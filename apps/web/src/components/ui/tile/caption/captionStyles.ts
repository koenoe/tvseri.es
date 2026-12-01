/**
 * What every captioned poster shares: the gap under the poster, the title's
 * and the meta line's type, the gap between them. One place, so a caption
 * reads the same under a Library tile, a search result and a hub poster.
 */

/** Poster to caption: 10px at every width */
export const CAPTION_STACK_GAP = 'gap-2.5';

/** Title to meta line: 4px */
export const CAPTION_GAP = 'gap-1';

/** The title: 13/20 semibold on phones, 14/20 from md */
export const CAPTION_TITLE_TYPE = 'text-meta font-semibold md:text-tile-title';

/** The meta line: 12/20 on phones, 13/20 from md */
export const CAPTION_META_TYPE = 'text-caption md:text-meta';

/** Between facts of one meta line: 8px, 12 from md */
export const CAPTION_FACT_GAP = 'gap-x-2 md:gap-x-3';

/** The inks: the dark ground's, and the search sheet's (white, `rk-`) */
export const CAPTION_TONE = {
  dark: { meta: 'text-white/60', title: 'text-white' },
  sheet: { meta: 'text-rk-w64', title: 'text-rk-text' },
} as const;

export type CaptionTone = keyof typeof CAPTION_TONE;
