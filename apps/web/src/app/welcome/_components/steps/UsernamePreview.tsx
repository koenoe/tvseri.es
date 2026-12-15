'use client';

import type { AppWelcome, AppWelcomeTile } from '@tvseri.es/schemas';
import { useMemo } from 'react';

import { CARD_PAD, CARD_SURFACE } from '@/components/ui/card/cardStyles';
import cn from '@/lib/cn';
import { pickedLine } from '@/lib/welcome/words';

import { useTiles } from '../../_lib/TilesContext';
import ProfileRail from '../ProfileRail';

const CARD_CLASS = cn(CARD_SURFACE, CARD_PAD, 'flex flex-col gap-4 md:p-7');

/** What the profile shows so far: the handle, the picks' line and posters */
export default function UsernamePreview({
  handle,
  welcome,
}: Readonly<{ handle: string; welcome: AppWelcome }>) {
  const { known, states } = useTiles();
  const picked = useMemo(() => {
    const tiles: AppWelcomeTile[] = [];
    let watching = 0;
    let caughtUp = 0;
    let watchlist = 0;
    for (const tile of known.values()) {
      const state = states.get(tile.seriesId) ?? tile.state;
      if (!state) {
        continue;
      }
      tiles.push(tile);
      if (state.kind === 'watching') {
        watching += 1;
      } else if (state.kind === 'finished' || state.kind === 'up-to-date') {
        caughtUp += 1;
      } else if (state.kind === 'watchlist') {
        watchlist += 1;
      }
    }
    return { line: pickedLine({ caughtUp, watching, watchlist }), tiles };
  }, [known, states]);
  const handleLabel = `@${handle}`;
  return (
    <div className={CARD_CLASS}>
      <div className="flex flex-col gap-1.5">
        <span
          className="truncate text-body-sm font-semibold text-white"
          title={handleLabel}
        >
          {handleLabel}
        </span>
        {picked.tiles.length > 0 ? (
          <p className="text-caption text-white/60 tabular-nums">
            {picked.line}
          </p>
        ) : (
          <p className="text-body-sm text-white/60">
            {welcome.username.nothingPicked}
          </p>
        )}
      </div>
      <ProfileRail tiles={picked.tiles} />
    </div>
  );
}
