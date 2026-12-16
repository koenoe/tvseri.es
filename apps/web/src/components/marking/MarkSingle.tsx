'use client';

import { useCallback } from 'react';

import Button from '@/components/ui/button/Button';
import ButtonLink from '@/components/ui/button/ButtonLink';
import { bookmarkGlyph } from '@/components/ui/icon/glyphs';
import cn from '@/lib/cn';
import type { ControlState } from '@/lib/marking/controlState';
import {
  type LinkState,
  ON_WATCHLIST,
  watchlistName,
} from '@/lib/marking/faceWords';
import { useShowActions } from '@/lib/marking/showActions';

import { BUTTON, FACT, ICON, ON_FILL } from './markControlStyles';
import { linkFace, type MarkShow } from './singleFace';

export type SingleState = Exclude<ControlState, { kind: 'new' }>;

type Props = Readonly<{ show: MarkShow; state: SingleState }>;

/**
 * "On watchlist" (filled bookmark) removes the series from the watchlist; the
 * others open the series page (`linkFace`).
 */
export default function MarkSingle({ show, state }: Props) {
  if (state.kind === 'watchlist') {
    return <OnWatchlist show={show} />;
  }
  return <SeriesLink show={show} state={state} />;
}

function OnWatchlist({ show }: Omit<Props, 'state'>) {
  const actions = useShowActions();
  const { id, title } = show;
  const prepare = useCallback(() => actions.prepare(id), [actions, id]);
  const remove = useCallback(
    () => actions.toggleWatchlist({ id, title }),
    [actions, id, title],
  );
  const classes = cn(BUTTON, 'w-full', ON_FILL);
  const name = watchlistName(ON_WATCHLIST, true, title);
  return (
    <Button
      aria-label={name}
      className={classes}
      icon={bookmarkGlyph}
      iconSize={ICON}
      onClick={remove}
      onFocus={prepare}
      onPointerEnter={prepare}
      pressed
      variant="outline"
    >
      {ON_WATCHLIST}
    </Button>
  );
}

function SeriesLink({
  show,
  state,
}: Omit<Props, 'state'> & Readonly<{ state: LinkState }>) {
  const face = linkFace(state, show);
  const classes = cn(BUTTON, 'w-full');
  return (
    <ButtonLink
      className={classes}
      href={face.href}
      icon={face.glyph}
      iconSize={ICON}
      variant="outline"
    >
      {face.fact ? (
        <>
          <span className="min-w-0 flex-1 truncate text-left">
            {face.label}
          </span>
          <span className={FACT}>{face.fact}</span>
        </>
      ) : (
        face.label
      )}
    </ButtonLink>
  );
}
