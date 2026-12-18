'use client';

import {
  OPTION_TITLE_CLASS,
  SEGMENT_CLASS,
  SEGMENTED_CLASS,
} from '@/components/connections/layout';
import { Segmented, SegmentedItem } from '@/components/ui/button/Segmented';
import cn from '@/lib/cn';
import { whoChoiceOf } from '@/lib/connections/plexCopy';
import type { LinkedPlexCard } from '@/lib/connections/plexPassView';
import { OPTION_LINE, OPTION_TEXT } from './PlexPauseRow';

const SEGMENTED = cn(SEGMENTED_CLASS, 'grid w-full grid-cols-2 md:self-auto');

/**
 * Whose plays count: everyone, or only the account a play named (the API
 * refuses any other); until a play named one, "Only you" is off and its
 * line says why. The line follows the choice in the same frame.
 */
export default function PlexWhoRow({
  onlyAccountId,
  setOnlyAccountId,
  who,
}: Readonly<{
  onlyAccountId: number | null;
  setOnlyAccountId: (id: number | null) => void;
  who: LinkedPlexCard['options']['who'];
}>) {
  const choice = whoChoiceOf(onlyAccountId);
  const { accountId } = who.me;
  const pickMe = () => accountId !== null && setOnlyAccountId(accountId);
  const pickAll = () => setOnlyAccountId(null);
  const everyone = choice === 'all';
  const onlyMe = choice === 'me';
  const noAccount = accountId === null;
  return (
    <div className="flex flex-col gap-2.5 py-3">
      <span className={OPTION_TEXT}>
        <b className={OPTION_TITLE_CLASS}>{who.title}</b>
        <span className={OPTION_LINE}>{who.lines[choice]}</span>
      </span>
      <Segmented className={SEGMENTED} label={who.title}>
        <SegmentedItem
          className={SEGMENT_CLASS}
          onClick={pickAll}
          pressed={everyone}
        >
          {who.all}
        </SegmentedItem>
        <SegmentedItem
          className={SEGMENT_CLASS}
          disabled={noAccount}
          onClick={pickMe}
          pressed={onlyMe}
        >
          {who.me.label}
        </SegmentedItem>
      </Segmented>
    </div>
  );
}
