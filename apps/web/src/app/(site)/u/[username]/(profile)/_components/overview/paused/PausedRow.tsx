'use client';

import Image from 'next/image';
import type { MouseEvent } from 'react';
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
  PAUSED_POSTER,
  PAUSED_ROW,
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

/** One show not watched for 3 months: poster, title, code and last day, Keep and Stopped */
export default function PausedRow({
  onKeep,
  row,
}: Readonly<{
  onKeep: (ids: ReadonlyArray<number>) => void;
  row: PausedRowView;
}>) {
  const marking = useMarking();
  const href = showPath(row.seriesId, row.slug);
  // The row folds out and the next one's buttons slide up under the
  // pointer: one press, one answer (`pressMark`)
  const key = `${row.seriesId}:paused`;
  const keep = (event: MouseEvent<HTMLButtonElement>) => {
    pressMark(key, event, () => onKeep([row.seriesId]));
  };
  // Stopped is the core's stop (the Remote's Q): the row leaves with every
  // list's copy, and the toast says where, with its Undo
  const stop = (event: MouseEvent<HTMLButtonElement>) => {
    pressMark(key, event, () => marking.stop(row.seriesId, row.title));
  };
  const keepLabel = `Keep ${row.title}`;
  // "Stopped" alone is terse: its name answers the lane's question in full
  const stopLabel = `Stopped watching ${row.title}`;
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
      {/* Keep and Stopped move focus to the next row's: a held Enter answers once */}
      <span className={PAUSED_ACTIONS} onKeyDownCapture={ignoreKeyRepeat}>
        <Button
          aria-label={keepLabel}
          className={LANE_ROW_BUTTON}
          onClick={keep}
          variant="outline"
        >
          Keep
        </Button>
        <Button
          aria-label={stopLabel}
          className={STOP}
          onClick={stop}
          variant="outline"
        >
          Stopped
        </Button>
      </span>
    </div>
  );
}
