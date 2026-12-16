'use client';

import type { AppWelcomeState, AppWelcomeTile } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';

import {
  type WelcomeStanding,
  welcomeStanding,
  welcomeTileWords,
} from '@/lib/welcome/standing';

import WelcomeTile from './WelcomeTile';

/** What every tile in a step's grid shares */
export type TileProps = Readonly<{
  mode: 'watched' | 'watching';
  onOpen: (tile: AppWelcomeTile) => void;
  onPreloadCard?: () => void;
  onTap: (tile: AppWelcomeTile, standing: WelcomeStanding) => void;
  /** Marked on Watched in this visit */
  seenHere: ReadonlySet<number>;
  states: ReadonlyMap<number, AppWelcomeState>;
}>;

/** A tile's state: the viewer's answer in this visit, else the server's */
export const tileState = (
  tile: AppWelcomeTile,
  states: TileProps['states'],
): AppWelcomeState => states.get(tile.seriesId) ?? tile.state;

/**
 * The poster grid of a step, for suggestions and search results alike: each
 * tile with its standing and words; the first row's art loads eagerly.
 * `children` come after the tiles (the next page's ghosts).
 */
export default function TileGrid({
  children,
  className,
  items,
  mode,
  onOpen,
  onPreloadCard,
  onTap,
  seenHere,
  states,
}: TileProps &
  Readonly<{
    children?: ReactNode;
    className: string;
    items: ReadonlyArray<AppWelcomeTile>;
  }>) {
  return (
    <div className={className} data-slot="welcome-grid">
      {items.map((tile, index) => {
        const state = tileState(tile, states);
        const standing = welcomeStanding(mode, state);
        const words = welcomeTileWords(
          mode,
          state,
          seenHere.has(tile.seriesId),
        );
        const eager = index < 6;
        return (
          <WelcomeTile
            eager={eager}
            key={tile.seriesId}
            mode={mode}
            onOpen={onOpen}
            onPreloadCard={onPreloadCard}
            onTap={onTap}
            standing={standing}
            state={state}
            tile={tile}
            words={words}
          />
        );
      })}
      {children}
    </div>
  );
}
