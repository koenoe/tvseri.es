'use client';

import Image from 'next/image';
import { type MouseEvent, useId } from 'react';
import Button from '@/components/ui/button/Button';
import CodeBadge from '@/components/ui/button/CodeBadge';
import MetaRow from '@/components/ui/meta/MetaRow';
import TileLink from '@/components/ui/tile/TileLink';
import { ignoreKeyRepeat } from '@/lib/a11y/ignoreKeyRepeat';
import cn from '@/lib/cn';
import { pressMark } from '@/lib/marking/pressGate';
import useMarking from '@/lib/marking/useMarking';
import showPath from '@/lib/routing/showPath';
import { LANE_ROW_BUTTON } from '../../blocks/laneRowButton';
import {
  PAUSED_ACTIONS,
  PAUSED_META,
  PAUSED_NOTE,
  PAUSED_POSTER,
  PAUSED_ROW,
  PAUSED_SNOOZE_NOTE,
  PAUSED_TITLE,
} from './pausedLayout';

const POSTER = cn(
  'image-rim relative block overflow-hidden bg-white/8',
  PAUSED_POSTER,
);
const TITLE = cn(PAUSED_TITLE, 'hover:underline');
const STOP = cn(LANE_ROW_BUTTON, 'text-white/80');

export type PausedRowView = Readonly<{
  code: string;
  lastWatched: string;
  /** The overview's last watch (ms): a newer one in this tab takes the row out */
  lastWatchedAt: number;
  posterImage: string;
  seriesId: number;
  slug: string;
  title: string;
}>;

/**
 * One series not watched for 3 months: poster, title, code and last day,
 * Snooze ("Back in 3 months" under it) and Stop watching
 */
export default function PausedRow({
  onSnooze,
  row,
}: Readonly<{
  onSnooze: (seriesId: number, title: string) => void;
  row: PausedRowView;
}>) {
  const marking = useMarking();
  const noteId = useId();
  const href = showPath(row.seriesId, row.slug);
  // The row folds out and the next one's buttons slide up under the
  // pointer: one press, one answer (`pressMark`)
  const key = `${row.seriesId}:paused`;
  const snooze = (event: MouseEvent<HTMLButtonElement>) => {
    pressMark(key, event, () => onSnooze(row.seriesId, row.title));
  };
  // Stop watching is the core's stop (the Remote's Q): the row leaves with
  // every list's copy, and the toast says where, with its Undo
  const stop = (event: MouseEvent<HTMLButtonElement>) => {
    pressMark(key, event, () => marking.stop(row.seriesId, row.title));
  };
  // each name says which series it answers for
  const snoozeLabel = `Snooze ${row.title}`;
  const stopLabel = `Stop watching ${row.title}`;
  return (
    <div className={PAUSED_ROW}>
      <TileLink
        aria-label={row.title}
        className="row-span-2 shrink-0"
        href={href}
        tabIndex={-1}
      >
        <span className={POSTER}>
          {row.posterImage ? (
            <Image
              alt=""
              className="object-cover saturate-[0.4] brightness-[0.8]"
              fill
              sizes="40px"
              src={row.posterImage}
            />
          ) : null}
        </span>
      </TileLink>
      <TileLink className={TITLE} href={href} title={row.title}>
        {row.title}
      </TileLink>
      <span className={PAUSED_META}>
        <MetaRow className="h-[22px] flex-1 gap-2.5" fit="drop">
          <CodeBadge code={row.code} size="meta" />
          <span className="min-w-0 truncate" title={row.lastWatched}>
            {row.lastWatched}
          </span>
        </MetaRow>
      </span>
      {/* Snooze and Stop watching move focus to the next row's: a held Enter answers once */}
      <span className={PAUSED_ACTIONS} onKeyDownCapture={ignoreKeyRepeat}>
        <Button
          aria-describedby={noteId}
          aria-label={snoozeLabel}
          className={LANE_ROW_BUTTON}
          onClick={snooze}
          variant="outline"
        >
          Snooze
        </Button>
        <Button
          aria-label={stopLabel}
          className={STOP}
          onClick={stop}
          variant="outline"
        >
          Stop watching
        </Button>
      </span>
      <span className={PAUSED_NOTE} id={noteId}>
        {PAUSED_SNOOZE_NOTE}
      </span>
    </div>
  );
}
