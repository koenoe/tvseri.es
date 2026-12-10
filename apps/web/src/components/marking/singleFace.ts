import {
  completeGlyph,
  onAirGlyph,
  playGlyph,
} from '@/components/ui/icon/glyphs';
import type { Glyph } from '@/components/ui/icon/types';
import { type LinkState, linkWords } from '@/lib/marking/faceWords';
import episodePath from '@/lib/routing/episodePath';

export type MarkShow = Readonly<{
  /** the series page (`showPath`) */
  href: string;
  id: number;
  /** "3 seasons": the tile's own fact, the end of "Finished" (none: the plain form) */
  seasons?: string | null;
  title: string;
}>;

export type LinkFace = Readonly<{
  /** the second fact, at the button's end; null: the label is centred */
  fact: string | null;
  glyph: Glyph;
  href: string;
  label: string;
}>;

const GLYPH = {
  finished: completeGlyph,
  'up-to-date': onAirGlyph,
  watching: playGlyph,
} as const satisfies Readonly<Record<LinkState['kind'], Glyph>>;

/**
 * The one button's face (`linkWords`): Continue opens the next episode on
 * the series page; Up to date and Finished open the series page (nothing
 * is marked).
 */
export function linkFace(state: LinkState, show: MarkShow): LinkFace {
  const { fact, label } = linkWords(state, show.seasons ?? null);
  const next = state.kind === 'watching' ? state.next : null;
  return {
    fact,
    glyph: GLYPH[state.kind],
    href: next
      ? episodePath(show.href, next.seasonNumber, next.episodeNumber)
      : show.href,
    label,
  };
}
