import type { LibraryShelf } from '@tvseri.es/schemas';
import {
  bookmarkGlyph,
  checkGlyph,
  clockGlyph,
  completeGlyph,
  heartGlyph,
  progressGlyph,
  showGlyph,
  stopGlyph,
} from '@/components/ui/icon/glyphs';
import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';
import { SHELVES } from './shelves';

export type ShelfEmptyCopy = Readonly<{
  glyph: Glyph | ToggleGlyph;
  title: string;
  sub?: string;
}>;

export const OWNER_EMPTY: Readonly<Record<LibraryShelf, ShelfEmptyCopy>> = {
  all: {
    glyph: showGlyph,
    sub: 'Every series you mark, save or favourite lands here once.',
    title: 'Nothing here yet',
  },
  favourites: {
    glyph: heartGlyph,
    sub: 'Your favourite series lead your profile.',
    title: 'No favourites yet',
  },
  finished: {
    glyph: completeGlyph,
    sub: 'Series you watch to the end land here.',
    title: 'Nothing finished yet',
  },
  snoozed: {
    glyph: clockGlyph,
    sub: 'Snooze a series you’ve paused and it waits here, then comes back to Watching.',
    title: 'Nothing snoozed',
  },
  stopped: {
    glyph: stopGlyph,
    sub: 'When you stop a series, it keeps your place here.',
    title: 'Nothing stopped',
  },
  'up-to-date': {
    glyph: checkGlyph,
    sub: 'Series you’ve caught up on wait here for their next episode.',
    title: 'Nothing up to date yet',
  },
  watching: {
    glyph: progressGlyph,
    sub: 'Start a series and it opens here.',
    title: 'Nothing in progress',
  },
  watchlist: {
    glyph: bookmarkGlyph,
    title: 'All clear. Everything you saved, you’ve started.',
  },
};

/**
 * Someone else's empty shelf, said plainly: it's their page. Stopped names
 * the shelf ("Nothing on koen’s Stopped shelf."), not a "yet"
 */
export const visitorEmptyTitle = (shelf: LibraryShelf, username: string) =>
  shelf === 'stopped'
    ? `Nothing on ${username}’s Stopped shelf.`
    : `Nothing on ${username}’s ${SHELVES[shelf].visitorNoun} yet.`;
