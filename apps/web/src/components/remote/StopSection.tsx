'use client';

import { useCallback, useId } from 'react';

import { stopGlyph } from '@/components/ui/icon/glyphs';
import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';
import { useIsSignedIn } from '@/lib/marking/hooks';

import KeyButton from './KeyButton';
import KeyRow from './KeyRow';
import { type StopKeyInput, stopKey } from './keys';
import type { RemoteMarking } from './marking';
import SectionHead from './SectionHead';

/** Q's icon: the stop square, swapped for a filled play once latched (Watching again, Back to watching) */
const Q_GLYPH: ToggleGlyph = {
  filled: (
    <path
      d="M7 4.8v14.4a1 1 0 0 0 1.5.86l11.6-7.2a1 1 0 0 0 0-1.72L8.5 3.94A1 1 0 0 0 7 4.8z"
      fill="currentColor"
    />
  ),
  outline: stopGlyph.outline,
};

/** The section head draws the stop square */
const HEAD_GLYPH: Glyph = { outline: stopGlyph.outline };

/** The section's note: the privacy rule at the moment of choice */
const NOTE = 'Members see Stopped';

const stateOf = (stop: RemoteMarking['stop']): StopKeyInput['state'] => {
  if (stop.unavailable) return 'unavailable';
  return stop.stopped === undefined ? 'loading' : 'ready';
};

/**
 * The Remote's This show section: Q, Stopped watching (latched: Watching
 * again), the same on the show page and every tile. Signed out there is
 * none (the ⋯ asks to sign in). On the show page the Remote stays open
 * after Q, as for F and W; a tile closes and leaves (`onLeave`), as its
 * list no longer holds the show.
 */
export default function StopSection({
  marking,
  onLeave,
  seriesName,
}: Readonly<{
  marking: RemoteMarking;
  /** A tile: after Q it closes and the tile leaves */
  onLeave?: () => void;
  /** Names the show in the toast ("Stopped The Bear at S02E03") */
  seriesName: string;
}>) {
  const noteId = useId();
  const signedIn = useIsSignedIn();
  const { nextEpisode, setStopped, stop } = marking;
  // latched: stopped, or snoozed (Back to watching ends it, as Watching
  // again ends a stop)
  const latched = stop.stopped === true || stop.snoozedUntil !== null;
  const toggle = useCallback(() => {
    setStopped(seriesName, !latched);
    onLeave?.();
  }, [latched, onLeave, seriesName, setStopped]);
  if (signedIn === false) {
    return null;
  }
  const model = stopKey({
    finished: marking.caughtUp === 'finished',
    keep: stop.keep,
    nextEpisode,
    pending: stop.pending,
    place: stop.place,
    snoozedUntil: stop.snoozedUntil,
    state: stateOf(stop),
    stopped: stop.stopped === true,
  });
  return (
    <>
      <SectionHead
        glyph={HEAD_GLYPH}
        note={NOTE}
        noteId={noteId}
        title="This series"
      />
      <KeyRow describedBy={noteId} label="This series">
        <KeyButton
          disabled={model.disabled}
          icon={Q_GLYPH}
          id="stop"
          keepOpen={onLeave === undefined}
          label={model.label}
          latched={model.latched}
          letter="Q"
          meta={model.meta}
          onSelect={toggle}
          pending={stop.pending}
          shape="wide"
        />
      </KeyRow>
    </>
  );
}
