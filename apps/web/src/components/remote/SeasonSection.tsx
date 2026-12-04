'use client';

import type { AiringBinge } from '@tvseri.es/schemas';
import { useCallback, useId } from 'react';
import { bingeGlyph, seasonGlyph } from '@/components/ui/icon/glyphs';
import { useIsSignedIn } from '@/lib/marking/hooks';
import { useAiringBinge } from '@/lib/series/airingBingeClient';
import { waitingIn } from '@/lib/series/binge';

import KeyButton from './KeyButton';
import KeyRow from './KeyRow';
import { type WaitKeyInput, waitKey } from './keys';
import type { RemoteMarking } from './marking';
import SectionHead from './SectionHead';

export type SeasonSectionProps = Readonly<{
  /**
   * The season to wait out, when the page has it (the show page, a lane's
   * item); undefined: read when the Remote opens
   */
  binge?: AiringBinge | null;
  /**
   * The show may have one (the tile knows it airs): the binge day is read
   * and its slot kept while it loads, so the Remote never grows. Without it
   * (and no `binge`) there is no Season section (History, Favourites)
   */
  mayWait?: boolean;
}>;

type Props = SeasonSectionProps &
  Readonly<{
    marking: RemoteMarking;
    seriesId: number;
    /** Names the show in the toast ("Tulsa King waits for all 10") */
    seriesName: string;
    /**
     * The show page stays open after B, as for F and W; a tile closes at
     * once, as Q does, and its row folds out
     */
    keepOpen: boolean;
  }>;

const stateOf = (
  signedIn: boolean | undefined,
  wait: RemoteMarking['wait'],
): WaitKeyInput['state'] => {
  if (signedIn === false) return 'signed-out';
  if (wait.unavailable) return 'unavailable';
  return wait.stored === undefined ? 'loading' : 'ready';
};

/**
 * The Remote's Season section, while a season airs weekly: "Season 4 ·
 * Airing weekly", then B, Wait for the full season (latched: Waiting for
 * the full season). One way to act, the same on the show page and tiles.
 */
export default function SeasonSection({
  binge: given,
  keepOpen,
  marking,
  mayWait = false,
  seriesId,
  seriesName,
}: Props) {
  const noteId = useId();
  const signedIn = useIsSignedIn();
  const read = useAiringBinge(seriesId, given === undefined && mayWait);
  const binge = given === undefined ? read : given;
  const { setWait, wait } = marking;
  const waiting = waitingIn(binge, wait.stored);
  const latched = waiting !== null;
  const toggle = useCallback(() => {
    if (binge) {
      setWait(binge, seriesName, !latched);
    }
  }, [binge, latched, seriesName, setWait]);
  // none to wait out; while it loads, only a show that may have one keeps the slot
  if (binge === null || (binge === undefined && !mayWait)) {
    return null;
  }
  const model = waitKey({
    binge,
    pending: wait.pending,
    state: stateOf(signedIn, wait),
    // a stopped show waits for nothing: B is off until Watching again
    stopped: marking.stop.stopped === true,
    waiting,
  });
  const title = binge ? `Season ${binge.season}` : 'Season';
  return (
    <>
      <SectionHead
        glyph={seasonGlyph}
        note="Airing weekly"
        noteId={noteId}
        title={title}
      />
      <KeyRow describedBy={noteId} label={title}>
        <KeyButton
          checked={model.checked}
          disabled={model.disabled}
          icon={bingeGlyph}
          id="wait"
          keepOpen={keepOpen}
          label={model.label}
          letter="B"
          meta={model.meta}
          onSelect={toggle}
          pending={wait.pending}
          shape="wide"
        />
      </KeyRow>
    </>
  );
}
