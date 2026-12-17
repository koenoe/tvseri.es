'use client';

import type { ScrobbleAccount } from '@tvseri.es/schemas';
import {
  OPTIONS_CLASS,
  SEGMENT_CLASS,
  SEGMENTED_CLASS,
} from '@/components/connections/layout';
import OptionRow from '@/components/connections/OptionRow';
import { Segmented, SegmentedItem } from '@/components/ui/button/Segmented';
import cn from '@/lib/cn';
import { whoChoiceOf, whoLine } from '@/lib/connections/plexCopy';
import { onlyLabel, PLEX_WORDS } from '@/lib/connections/plexWords';
import Switch from './Switch';

/**
 * "Only <account>" needs an account a scrobble has named (the API refuses any
 * other); until then it is off and says why.
 */
export default function PlexOptions({
  account,
  connected,
  onlyAccountId,
  paused,
  setOnlyAccountId,
  setPaused,
}: Readonly<{
  connected: boolean;
  /** The account "Only …" names: the saved one, else the last scrobble's */
  account: ScrobbleAccount | null;
  onlyAccountId: number | null;
  paused: boolean;
  setOnlyAccountId: (id: number | null) => void;
  setPaused: (paused: boolean) => void;
}>) {
  const choice = whoChoiceOf(onlyAccountId);
  const line = whoLine(choice, account !== null);
  const classes = cn(OPTIONS_CLASS, connected && 'border-plex/18');
  const togglePause = () => setPaused(!paused);
  const pickMe = () => account && setOnlyAccountId(account.id);
  const pickAll = () => setOnlyAccountId(null);
  const noAccount = account === null;
  const onlyMe = choice === 'me';
  const everyone = choice === 'all';
  return (
    <div className={classes}>
      <OptionRow
        description={PLEX_WORDS.pause.line}
        title={PLEX_WORDS.pause.title}
      >
        <Switch
          aria-label={PLEX_WORDS.pause.title}
          checked={paused}
          onClick={togglePause}
        />
      </OptionRow>
      <OptionRow description={line} title={PLEX_WORDS.who.title}>
        <Segmented className={SEGMENTED_CLASS} label={PLEX_WORDS.who.title}>
          <SegmentedItem
            className={SEGMENT_CLASS}
            disabled={noAccount}
            onClick={pickMe}
            pressed={onlyMe}
          >
            {onlyLabel(account)}
          </SegmentedItem>
          <SegmentedItem
            className={SEGMENT_CLASS}
            onClick={pickAll}
            pressed={everyone}
          >
            {PLEX_WORDS.who.everyone}
          </SegmentedItem>
        </Segmented>
      </OptionRow>
    </div>
  );
}
