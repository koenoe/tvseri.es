import { Suspense } from 'react';

import MetaRow from '@/components/ui/meta/MetaRow';
import { GHOST_LOOK } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';

import RegionLine from './RegionLine';
import UpdatedLine from './UpdatedLine';

const HUB_TITLE_GHOST = cn('h-3 w-31 rounded-4', GHOST_LOOK.loading);

/** "Updated Nov 10" while the day is looked up: a bar the line's width (the last item of the row, so nothing beside it moves) */
function UpdatedGhost() {
  return <span aria-hidden className={HUB_TITLE_GHOST} />;
}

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
        <Suspense fallback={<UpdatedGhost />}>
          <UpdatedLine />
        </Suspense>
      </MetaRow>
    </section>
  );
}
