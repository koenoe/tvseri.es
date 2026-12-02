import { Suspense } from 'react';

import { calendarGlyph } from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';

import { META_ITEM_GHOST } from './metaGhost';
import RegionLine from './RegionLine';
import UpdatedLine from './UpdatedLine';

/**
 * "Updated Nov 10" while the day is looked up: the item itself, invisible,
 * with the widest day it can show ("May 30" in both type sizes), under the
 * pulsing bar, so the row has the line's height and wraps where the real
 * line would (a bare bar was 12px tall and one width at every type size).
 */
const UPDATED_GHOST = (
  <MetaItem className={META_ITEM_GHOST} icon={calendarGlyph}>
    <span aria-hidden="true">Updated May 30</span>
  </MetaItem>
);

/**
 * Discover, one line about the page, and the region meta.
 * The region line is the viewer's (a client piece); from the second visit
 * on the pre-paint hint draws it at first paint, so "Updated" never moves.
 */
export default function HubTitle() {
  return (
    <section
      aria-labelledby="discover-title"
      className="mx-auto flex w-full max-w-page flex-col gap-3 px-gutter"
    >
      <h1 className="font-display text-display" id="discover-title">
        Discover
      </h1>
      <p className="max-w-130 text-body-sm text-white/80 md:text-body">
        Six ways into every series, and our all-time favourites. Every tile
        opens its own page.
      </p>
      <MetaRow className="min-h-6 flex-wrap gap-y-1.5 text-meta md:text-body-sm">
        <RegionLine />
        <Suspense fallback={UPDATED_GHOST}>
          <UpdatedLine />
        </Suspense>
      </MetaRow>
    </section>
  );
}
