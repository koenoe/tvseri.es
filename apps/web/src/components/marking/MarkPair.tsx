'use client';

import Button from '@/components/ui/button/Button';
import { eyeGlyph, plusGlyph } from '@/components/ui/icon/glyphs';
import cn from '@/lib/cn';
import {
  SEEN_IT,
  seenItName,
  WATCHLIST,
  watchlistName,
} from '@/lib/marking/faceWords';
import { useShowActions } from '@/lib/marking/showActions';

import { BUTTON, ICON, type MarkLook, PAIR, SOLID } from './markControlStyles';
import type { MarkShow } from './singleFace';

/**
 * Seen it marks every aired episode not yet watched, with no date (`markSeen`).
 * The series' marking state is fetched on hover or focus, and a press waits for
 * it; signed out, a press asks to sign in. What the press did is the toast's,
 * with Undo.
 */
export default function MarkPair({
  look,
  show,
}: Readonly<{ look: MarkLook; show: MarkShow }>) {
  const actions = useShowActions();
  const { id, title } = show;
  const prepare = () => actions.prepare(id);
  const add = () => actions.toggleWatchlist({ id, title });
  const seen = () => actions.markShowWatched({ id, title });
  const solid = cn(BUTTON, SOLID);
  const addName = watchlistName(WATCHLIST, false, title);
  const seenName = seenItName(title);
  return (
    <span className={PAIR[look]}>
      <Button
        aria-label={addName}
        className={solid}
        icon={plusGlyph}
        iconSize={ICON}
        onClick={add}
        onFocus={prepare}
        onPointerEnter={prepare}
        variant="primary"
      >
        {WATCHLIST}
      </Button>
      <Button
        aria-label={seenName}
        className={BUTTON}
        icon={eyeGlyph}
        iconSize={ICON}
        onClick={seen}
        onFocus={prepare}
        onPointerEnter={prepare}
        variant="outline"
      >
        {SEEN_IT}
      </Button>
    </span>
  );
}
