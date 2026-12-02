'use client';

import { useLayoutEffect } from 'react';

import { globeGlyph } from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import cn from '@/lib/cn';
import { ensureRegionHint } from '@/lib/region/regionHint';
import { regionLine } from '@/lib/region/regionLine';
import { useRegion } from '@/lib/region/useRegion';

import { META_ITEM_GHOST } from './metaGhost';

/*
 * Until React knows the region, the slot draws the line from the pre-paint
 * hint (`lib/region/regionHint`): `--region-line` holds its text and
 * `data-region` on <html> says whose it is. `stored` (this viewer's, from
 * an earlier visit): the line itself, so React's line replaces it with the
 * same text and nothing moves. `guess` (first visit: the browser language's
 * country) or no hint: the item is laid out invisibly (icon and text) and
 * one pulsing bar covers all of it, from the icon's left edge like the line
 * that replaces it and the "Updated" bar beside it.
 */
// `[:root[data-region=stored]_&]` is the stored state
const SLOT = cn(
  META_ITEM_GHOST,
  '[:root[data-region=stored]_&]:visible [:root[data-region=stored]_&]:before:hidden',
);
// on the text's baseline, as the real line's text sits: centred, the box
// grew the 20px line by a pixel or so, and the row closed up when the line came
const TEXT =
  "inline-block after:content-[var(--region-line,'Streaming_in_the_United_States')]";

const PLACEHOLDER = (
  <MetaItem className={SLOT} icon={globeGlyph} tone="highlight">
    <span aria-hidden="true" className={TEXT} />
  </MetaItem>
);

/**
 * The placeholder, with the hint it draws from: a document that opened on
 * another page has none yet (the pre-paint script draws the line on Discover
 * only), so it is applied here before the first paint. On Discover's own
 * document the script already did, and this does nothing.
 */
function Placeholder() {
  // the hint lives on <html>, outside React; a layout effect, so it is
  // there in the frame the placeholder first paints in
  useLayoutEffect(ensureRegionHint, []);
  return PLACEHOLDER;
}

/**
 * "Streaming in the United Kingdom": the viewer's saved country, else where
 * the request comes from (`/api/region`). A client piece, so the Discover
 * page stays fully static and no view runs a function for it; drawn before
 * first paint from the second visit on, so "Updated" after it never moves.
 */
export default function RegionLine() {
  const region = useRegion();
  if (region === false) {
    // No line rather than a wrong one. Only reachable from the invisible
    // slot (a stored hint is known at once and asks nothing), so the row
    // closes up once instead of keeping a blank gap before "Updated"
    return null;
  }
  if (region === null) {
    return <Placeholder />;
  }
  return (
    <MetaItem icon={globeGlyph} tone="highlight">
      {regionLine(region)}
    </MetaItem>
  );
}
