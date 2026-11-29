'use client';

import { formatRuntime } from '@tvseri.es/utils';
import * as m from 'motion/react-m';
import { memo, type ReactNode, useId, useRef } from 'react';

import CodeBadge from '@/components/ui/button/CodeBadge';
import MetaRow from '@/components/ui/meta/MetaRow';
import TileLink from '@/components/ui/tile/TileLink';
import cn from '@/lib/cn';

import type { DiaryRow as Row } from '@/lib/profile/diary';
import BulkBadge from './BulkBadge';
import DiaryEpisodes from './DiaryEpisodes';
import DiaryPoster, { DiaryGlow } from './DiaryPoster';
import { HeadTag } from './DiaryTag';
import { useDiaryLayout } from './diaryMotion';
import {
  DIARY_ROW,
  DIARY_ROW_ACTION_CELL,
  DIARY_ROW_END_CELL,
  DIARY_ROW_GRID,
  DIARY_ROW_GRID_PLUS,
  DIARY_ROW_META_CELL,
  DIARY_ROW_TEXT,
  DIARY_ROW_TITLE_CELL,
} from './diaryStyles';
import { episodeHref } from './episodeHref';

const TITLE = cn(
  'flex h-7 min-w-0 items-center gap-2.5 text-[20px] font-semibold leading-7 tracking-[-0.005em] max-md:h-6 max-md:text-[16px] max-md:leading-6 max-md:tracking-normal',
  DIARY_ROW_TITLE_CELL,
);

/** The code line: static, so a single's link covers the whole head */
const META = cn(
  'static h-6 gap-2 text-[14px] leading-5 text-white/85 max-md:text-[13px] max-md:leading-[18px]',
  DIARY_ROW_META_CELL,
);

/**
 * A run's range (`S01E10–S02E03`) gives way first where the code line is
 * short (a 360px phone): it ends in an ellipsis, the count stays whole
 */
const RANGE = 'block min-w-0 shrink truncate text-center leading-[22px]';

/**
 * The head's end: where it came from, then the runtime, on one centre line;
 * the tag as far from the runtime as the runtime is from the ⋯ (20px, a
 * phone's 12). Neither ever truncates: the show and the count give way.
 */
const END = cn(
  'flex shrink-0 items-center gap-5 max-md:gap-3',
  DIARY_ROW_END_CELL,
);

/** The runtime, a 22px figure (15px on a phone) */
const RUNTIME =
  'whitespace-nowrap text-[22px] font-semibold leading-7 tabular-nums max-md:text-[15px] max-md:leading-6';

/**
 * One show on one day, lit by its poster: poster, the show, the code with
 * the episode's title or "N episodes", the runtime and a 32px slot. A
 * one-episode row opens that episode; a run lists its episodes under the
 * head, always open (`DiaryEpisodes`: three lines, then Show all). The
 * page passes the slot's control (`action`: the owner's ⋯ or a visitor's
 * +, always shown, at every width) and a visitor's tag. Where it came from
 * sits by the runtime (`HeadTag`), or per line in a mixed run.
 */
function DiaryRow({
  action,
  owner = false,
  row,
  tag,
}: Readonly<{
  action?: ReactNode;
  /** The owner's History: a tag from elsewhere links to where it's managed */
  owner?: boolean;
  row: Row;
  tag?: ReactNode;
}>) {
  const layout = useDiaryLayout();
  const titleId = useId();
  const glow = useRef<HTMLCanvasElement>(null);
  const single = row.episodes.length === 1;
  const only = single ? row.episodes[0] : undefined;
  const href = only ? episodeHref(row, only.season, only.episode) : null;
  const runtime = formatRuntime(row.runtime);
  const gridClasses = cn(DIARY_ROW_GRID, action && DIARY_ROW_GRID_PLUS);
  const actionClasses = cn('relative z-10 flex', DIARY_ROW_ACTION_CELL);
  const actionCell = action ? (
    <span className={actionClasses}>{action}</span>
  ) : null;

  return (
    <m.div className={DIARY_ROW} data-diary-row {...layout}>
      <div className={gridClasses}>
        <DiaryPoster glowRef={glow} src={row.poster} />
        <span className={DIARY_ROW_TEXT}>
          <span className={TITLE}>
            {href ? (
              <TileLink
                className="truncate after:absolute after:inset-0"
                href={href}
                prefetchOn="intent"
              >
                {row.show}
              </TileLink>
            ) : (
              <span className="truncate" id={titleId}>
                {row.show}
              </span>
            )}
            {tag ? <span className="relative z-10 shrink-0">{tag}</span> : null}
          </span>
          <MetaRow className={META}>
            <CodeBadge
              className={single ? undefined : RANGE}
              code={row.range}
              size="meta"
            />
            {single ? (
              row.title ? (
                <span className="truncate">{row.title}</span>
              ) : null
            ) : (
              <span className="shrink-0">{row.episodes.length} episodes</span>
            )}
            {row.bulk ? <BulkBadge /> : null}
          </MetaRow>
        </span>
        {row.tag || runtime ? (
          <span className={END}>
            {row.tag ? <HeadTag owner={owner} tag={row.tag} /> : null}
            {runtime ? <span className={RUNTIME}>{runtime}</span> : null}
          </span>
        ) : null}
        {actionCell}
      </div>
      {/* after the grid: the row's first child stays its grid (the e2e reads it) */}
      {row.poster ? <DiaryGlow ref={glow} /> : null}
      {single ? null : <DiaryEpisodes row={row} titleId={titleId} />}
    </m.div>
  );
}

const MemoDiaryRow = memo(DiaryRow);
MemoDiaryRow.displayName = 'DiaryRow';

export default MemoDiaryRow;
