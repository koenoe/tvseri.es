'use client';

import { useCallback, useState } from 'react';

import { textLinkStyles } from '@/components/ui/button/buttonStyles';
import SourceTag from '@/components/ui/source/SourceTag';
import cn from '@/lib/cn';
import { viewerTimeZone } from '@/lib/format/viewerZone';
import { episodeLabel } from '@/lib/marking/copy';
import { type ChipState, isWatchedChip } from '@/lib/marking/history/chips';
import { chipStatus } from '@/lib/marking/history/status';
import { useEpisodeRecord } from '@/lib/marking/hooks';
import type { EpisodeRef } from '@/lib/marking/types';
import { isElsewhere, sourceHref } from '@/lib/watchSource/look';
import { openPicker } from '../../_lib/dialogs';
import { useShow } from '../../_lib/ShowProvider';

const LINK = textLinkStyles({ className: 'ml-auto shrink-0 text-caption' });
const LINE =
  'flex items-center gap-3 rounded-14 bg-black/20 px-4 py-3.5 text-meta';

/**
 * The last chip touched: "S02E03 Sundae · Don’t
 * remember when · Change date" (Add a date when not watched); a watch from
 * elsewhere names where, "S02E03 Ghosts [Netflix sync] Nov 28, 22:41".
 */
export default function DetailLine({
  airDate,
  episode,
  state,
  title,
}: Readonly<{
  episode: EpisodeRef;
  state: ChipState;
  title: string | undefined;
  airDate: string | undefined;
}>) {
  const show = useShow();
  const record = useEpisodeRecord(show.id, episode);
  const [now] = useState(Date.now);
  const [timeZone] = useState(viewerTimeZone);
  const name = episodeLabel(episode, title);
  const watched = isWatchedChip(state);
  // where a watch from elsewhere came from, just left of its date (HS
  // Final 5); the viewer's own, so a link (an import's only from History,
  // which knows the last import)
  const tag = watched && isElsewhere(record?.source) ? record.source : null;
  const tagHref = tag && tag !== 'csv' ? sourceHref(tag, false) : null;
  // a phone has no room for the name, the tag and the date on one line:
  // the date and Change date go under them
  const lineClasses = cn(LINE, tag && 'max-sm:flex-wrap max-sm:gap-y-2');
  const date = useCallback(() => {
    openPicker({
      kind: 'one',
      refs: [episode],
      seriesId: show.id,
      what: episodeLabel(episode, title),
    });
  }, [episode, show.id, title]);
  return (
    <div className={lineClasses}>
      <b className="max-w-full truncate font-semibold">{name}</b>
      {tag ? <SourceTag href={tagHref} source={tag} /> : null}
      <span className="truncate text-white/60">
        {chipStatus(state, record, airDate, now, timeZone)}
      </span>
      {state === 'na' ? null : (
        <button className={LINK} onClick={date} type="button">
          {watched ? 'Change date' : 'Add a date'}
        </button>
      )}
    </div>
  );
}
