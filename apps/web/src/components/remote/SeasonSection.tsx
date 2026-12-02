'use client';

import { useCallback, useId } from 'react';

import { bingeGlyph, seasonGlyph } from '@/components/ui/icon/glyphs';
import { useIsSignedIn } from '@/lib/marking/hooks';
import { type AiringBinge, heldIn } from '@/lib/series/binge';

import KeyButton from './KeyButton';
import KeyRow from './KeyRow';
import { waitKey } from './keys';
import type { RemoteMarking } from './marking';
import SectionHead from './SectionHead';

type Props = Readonly<{
  binge: AiringBinge;
  marking: RemoteMarking;
  /** Names the show in the toast ("Tulsa King waits for all 10") */
  seriesName: string;
  /**
   * The show page stays open after B, as for F and W; a tile closes at
   * once, as Hide does, and its row folds out
   */
  keepOpen: boolean;
}>;

/**
 * The Remote's Season section, while a season airs weekly: "Season 4 ·
 * Airing weekly", then B, Wait for the full season (latched: Waiting for
 * the full season). One way to act, the same on the show page and tiles.
 */
export default function SeasonSection({
  binge,
  keepOpen,
  marking,
  seriesName,
}: Props) {
  const noteId = useId();
  const signedIn = useIsSignedIn();
  const { setWait, wait } = marking;
  const held = heldIn(binge, wait.stored);
  const state =
    signedIn === false
      ? 'signed-out'
      : wait.stored === undefined
        ? 'loading'
        : 'ready';
  const model = waitKey({ binge, held, pending: wait.pending, state });
  const latched = held !== null;
  const toggle = useCallback(() => {
    setWait(binge, seriesName, !latched);
  }, [binge, latched, seriesName, setWait]);
  const title = `Season ${binge.season}`;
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
        />
      </KeyRow>
    </>
  );
}
