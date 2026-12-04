'use client';

import { formatRuntime } from '@tvseri.es/utils';
import { AnimatePresence } from 'motion/react';
import { type Ref, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { useMotionLive } from '@/components/motion/ArmedMaxMotion';
import FoldPresence from '@/components/motion/FoldPresence';
import CodeBadge from '@/components/ui/button/CodeBadge';
import ExpandButton from '@/components/ui/fold/ExpandButton';
import { FOLD_PILL_SMALL } from '@/components/ui/fold/foldPill';
import TileLink from '@/components/ui/tile/TileLink';
import { useRevealFocus } from '@/lib/a11y/useRevealFocus';
import cn from '@/lib/cn';

import type { DiaryEpisode, DiaryRow } from '@/lib/profile/diary';
import { LineTag } from './DiaryTag';
import { RUN_LINES } from './daySize';
import { useDiaryLayoutBump } from './diaryMotion';
import { DIARY_RUN, DIARY_RUN_LINE, DIARY_RUN_LIST } from './diaryStyles';
import { episodeHref } from './episodeHref';

const LINE = cn(
  DIARY_RUN_LINE,
  'text-[14px] leading-5 text-white/85 max-md:text-[13px] max-md:leading-[18px]',
);

/**
 * The card's pill (`FOLD_PILL_SMALL`), centred in the whole card (not
 * under the indented lines): 10px under the lines, 12px over the card's
 * foot (with the run's own 8px, a phone's 6px)
 */
const PILL = 'mt-2.5 mb-1 self-center max-md:mb-1.5';

/** One episode: code, title, (a mixed run's tag,) runtime, opening the episode */
function EpisodeLine({
  episode,
  ref,
  row,
}: Readonly<{
  episode: DiaryEpisode;
  ref?: Ref<HTMLAnchorElement>;
  row: DiaryRow;
}>) {
  const href = episodeHref(row, episode.season, episode.episode);
  return (
    <TileLink className={LINE} href={href} prefetchOn="intent" ref={ref}>
      <CodeBadge code={episode.code} size="meta" />
      <span className="min-w-0 truncate">{episode.title}</span>
      <span className="ml-auto flex shrink-0 items-center gap-2">
        {episode.tag ? <LineTag tag={episode.tag} /> : null}
        <span className="whitespace-nowrap text-[13px] leading-[18px] tabular-nums text-white/60">
          {formatRuntime(episode.runtime)}
        </span>
      </span>
    </TileLink>
  );
}

/** The first line Show all opened, in place: it is still folding open */
const focusInPlace = (line: HTMLAnchorElement) => {
  line.focus({ preventScroll: true });
};

/** How far the lines past the first three reach under them */
const restHeight = (list: HTMLElement | null) => {
  const last = list?.children[RUN_LINES - 1];
  return list && last
    ? list.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom
    : 0;
};

/**
 * A run's episodes, always open under its card's head: the first three
 * lines (code, title, runtime, each opening its episode), then past them
 * the card's dashed "Show all N" pill, centred in it, which folds the rest
 * open in place (`FoldPresence`, each line an `li` of the one list) and moves focus to
 * the first line it opened, as a capped lane does (`CappedRows`). The
 * rest mount only for that press.
 *
 * The fold runs while the month's Motion is live; without it (`domMax`
 * still loading, or failed) the lines appear and go at once instead of
 * sitting at their shut start. Show fewer folds them shut when the pill
 * stays on screen; a long run read down past its head shuts at once and
 * the page keeps the pill where it was, so the reader isn't left below the
 * card. A
 * line that leaves for any other reason (a mark undone) goes at once.
 */
export default function DiaryEpisodes({
  row,
  titleId,
}: Readonly<{ row: DiaryRow; titleId: string }>) {
  const live = useMotionLive();
  const bump = useDiaryLayoutBump();
  const id = useId();
  const [open, setOpen] = useState(false);
  // Show fewer's own fold (the presence's `custom`); any other leave snaps
  const [folds, setFolds] = useState(false);
  const [presence, setPresence] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const pill = useRef<HTMLButtonElement>(null);
  const reveal = useRevealFocus(focusInPlace);
  const shown = row.episodes.slice(0, RUN_LINES);
  const rest = row.episodes.slice(RUN_LINES);
  const total = row.episodes.length;

  const toggle = () => {
    if (!open) {
      reveal.arm();
      bump();
      setFolds(false);
      setOpen(true);
      return;
    }
    const top = pill.current?.getBoundingClientRect().top ?? 0;
    if (top - restHeight(list.current) >= 0) {
      bump();
      setFolds(live);
      setOpen(false);
      return;
    }
    // A new presence drops the rest in this commit (an exit, even a
    // snapped one, would hold them a frame); the page then moves by what
    // left above the pill, so it stays under the pointer
    flushSync(() => {
      setFolds(false);
      setOpen(false);
      setPresence((current) => current + 1);
    });
    const moved = (pill.current?.getBoundingClientRect().top ?? top) - top;
    window.scrollBy(0, moved);
  };

  const label = `Show all ${total}`;
  return (
    <div className={DIARY_RUN}>
      <ul className={DIARY_RUN_LIST} id={id} ref={list}>
        {shown.map((episode) => (
          <li key={episode.key}>
            <EpisodeLine episode={episode} row={row} />
          </li>
        ))}
        <AnimatePresence custom={folds} initial={false} key={presence}>
          {open
            ? rest.map((episode, index) => (
                <FoldPresence appear={live} as="li" key={episode.key} whenAsked>
                  <EpisodeLine
                    episode={episode}
                    ref={index === 0 ? reveal.ref : undefined}
                    row={row}
                  />
                </FoldPresence>
              ))
            : null}
        </AnimatePresence>
      </ul>
      {rest.length > 0 ? (
        <ExpandButton
          aria-controls={id}
          aria-describedby={titleId}
          className={PILL}
          label={label}
          layout={FOLD_PILL_SMALL}
          onClick={toggle}
          open={open}
          ref={pill}
        />
      ) : null}
    </div>
  );
}
