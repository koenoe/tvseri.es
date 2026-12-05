'use client';

import { useCallback, useId, useState } from 'react';

import { stopGlyph } from '@/components/ui/icon/glyphs';
import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';
import { useIsSignedIn } from '@/lib/marking/hooks';

import KeyButton from './KeyButton';
import KeyRow from './KeyRow';
import { type StopKeyInput, snoozeKey, stopKey } from './keys';
import type { RemoteMarking } from './marking';
import SectionHead from './SectionHead';

/** Latched, both keys draw the answer they offer: a filled play (Watching again, Back to watching) */
const RESUME_FILLED = (
  <path
    d="M7 4.8v14.4a1 1 0 0 0 1.5.86l11.6-7.2a1 1 0 0 0 0-1.72L8.5 3.94A1 1 0 0 0 7 4.8z"
    fill="currentColor"
  />
);

/** Q's icon: the stop square, swapped for a filled play once latched */
const Q_GLYPH: ToggleGlyph = {
  filled: RESUME_FILLED,
  outline: stopGlyph.outline,
};

/**
 * S's icon: pause bars in Q's circle (the Paused lane's pause, drawn at
 * the stop's size so the pair matches), a filled play once latched
 */
const S_GLYPH: ToggleGlyph = {
  filled: RESUME_FILLED,
  outline: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M10 15V9M14 15V9" />
    </>
  ),
};

/** The section head draws the stop square */
const HEAD_GLYPH: Glyph = { outline: stopGlyph.outline };

/** The section's note: the privacy rule at the moment of choice (members see both shelves) */
const NOTE = 'Members see Snoozed and Stopped';

const stateOf = (stop: RemoteMarking['stop']): StopKeyInput['state'] => {
  if (stop.unavailable) return 'unavailable';
  return stop.stopped === undefined ? 'loading' : 'ready';
};

type Pressed = 'snooze' | 'stop';

/**
 * The key a `paused` write belongs to: the one pressed here, else (the
 * Remote reopened while it is on its way) the one it latched
 */
const pendingKey = (
  stop: RemoteMarking['stop'],
  pressed: Pressed | null,
): Pressed | null => {
  if (!stop.pending) return null;
  return pressed ?? (stop.snoozedUntil !== null ? 'snooze' : 'stop');
};

/**
 * The Remote's This series section: S, Snooze (latched: Back to watching),
 * and Q, Stopped watching (latched: Watching again), side by side, the same
 * on the show page and every tile. One `paused` answer between them: a stop
 * replaces a snooze, and a stopped series can't snooze. Signed out there is
 * none (the ⋯ asks to sign in). On the show page the Remote stays open
 * after S or Q, as for F and W; a tile closes and leaves (`onLeave`), as
 * its list no longer holds the series.
 */
export default function StopSection({
  marking,
  onLeave,
  seriesName,
}: Readonly<{
  marking: RemoteMarking;
  /** A tile: after S or Q it closes and the tile leaves */
  onLeave?: () => void;
  /** Names the series in the toast ("Stopped The Bear at S02E03") */
  seriesName: string;
}>) {
  const noteId = useId();
  const signedIn = useIsSignedIn();
  const [pressed, setPressed] = useState<Pressed | null>(null);
  const { nextEpisode, setSnoozed, setStopped, stop } = marking;
  const stopped = stop.stopped === true;
  const snoozed = !stopped && stop.snoozedUntil !== null;
  const toggleStop = useCallback(() => {
    setPressed('stop');
    setStopped(seriesName, !stopped);
    onLeave?.();
  }, [onLeave, seriesName, setStopped, stopped]);
  const toggleSnooze = useCallback(() => {
    setPressed('snooze');
    setSnoozed(seriesName, !snoozed);
    onLeave?.();
  }, [onLeave, seriesName, setSnoozed, snoozed]);
  if (signedIn === false) {
    return null;
  }
  const pending = pendingKey(stop, pressed);
  const snoozePending = pending === 'snooze';
  const stopPending = pending === 'stop';
  const input = {
    finished: marking.caughtUp === 'finished',
    keep: stop.keep,
    nextEpisode,
    place: stop.place,
    snoozedUntil: stop.snoozedUntil,
    state: stateOf(stop),
    stopped,
  };
  const snoozeModel = snoozeKey({
    ...input,
    now: Date.now(),
    pending: snoozePending,
  });
  const stopModel = stopKey({ ...input, pending: stopPending });
  const keepOpen = onLeave === undefined;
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
          disabled={snoozeModel.disabled}
          icon={S_GLYPH}
          id="snooze"
          keepOpen={keepOpen}
          label={snoozeModel.label}
          latched={snoozeModel.latched}
          letter="S"
          meta={snoozeModel.meta}
          onSelect={toggleSnooze}
          pending={snoozePending}
        />
        <KeyButton
          disabled={stopModel.disabled}
          icon={Q_GLYPH}
          id="stop"
          keepOpen={keepOpen}
          label={stopModel.label}
          latched={stopModel.latched}
          letter="Q"
          meta={stopModel.meta}
          onSelect={toggleStop}
          pending={stopPending}
        />
      </KeyRow>
    </>
  );
}
