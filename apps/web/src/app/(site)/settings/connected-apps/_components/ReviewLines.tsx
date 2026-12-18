'use client';

import type { EpisodeOption, SeriesCandidate } from '@tvseri.es/schemas';
import { useCallback, useRef } from 'react';
import { flushSync } from 'react-dom';

import Button from '@/components/ui/button/Button';
import CodeBadge from '@/components/ui/button/CodeBadge';
import { checkGlyph } from '@/components/ui/icon/glyphs';
import type {
  LooksWatchedItem,
  ReviewItem,
} from '@/lib/connections/review/serviceReview';
import { markWatchedLabel, REVIEW_WORDS } from '@/lib/connections/review/words';
import type { ProblemItem } from '@/lib/import/problems';
import {
  candidateLabel,
  episodeChipLabel,
  whichEpisodeLine,
} from '@/lib/import/problemWords';
import type { SearchShow } from '@/lib/search/searchView';
import ManualSearch from '../../_components/problems/ManualSearch';
import OptionChip from '../../_components/problems/OptionChip';
import type { reviewHandlers } from '../_lib/serviceReviewHandlers';
import ReviewEntry, { ReviewPickLine } from './ReviewEntry';

type Handlers = ReturnType<typeof reviewHandlers>;

const CHIPS = 'flex flex-wrap gap-2';

/** The options stand on the pass's ground, not on the page's */
const EXPECTS = 'mb-2 text-meta text-white/80';

/** Started, with a later episode started after it: one press marks it */
export function LooksWatchedLine({
  item,
  onMark,
  onSkip,
}: Readonly<{
  item: LooksWatchedItem;
  onMark: (item: LooksWatchedItem) => void;
  onSkip: (item: ReviewItem) => void;
}>) {
  const mark = useCallback(() => onMark(item), [item, onMark]);
  const skip = useCallback(() => onSkip(item), [item, onSkip]);
  const name = markWatchedLabel(item.title);
  const line = (
    <span className="flex min-w-0 flex-col py-1 pr-3">
      <span className="flex items-center gap-2 text-[15px]/5 font-medium">
        <span className="truncate">{item.series}</span>
        <CodeBadge className="h-4 flex-none" code={item.code} size="tile" />
      </span>
      <span className="text-[13px]/4.5 text-white/80">{item.reason}</span>
    </span>
  );
  // On a phone its check alone, so the reason keeps its line
  const action = (
    <Button
      aria-label={name}
      className="max-sm:w-9 max-sm:justify-center max-sm:px-0 max-sm:has-[>svg:first-child]:pl-0"
      icon={checkGlyph}
      onClick={mark}
      size="sm"
      variant="tonal"
    >
      <span className="max-sm:hidden">{REVIEW_WORDS.markWatched}</span>
    </Button>
  );
  return (
    <ReviewEntry
      action={action}
      itemKey={item.key}
      line={line}
      onSkip={skip}
      title={item.title}
    />
  );
}

type PickProps = Readonly<{
  handlers: Handlers;
  item: ProblemItem;
  onToggle: (key: string) => void;
  /** The line that is open; one at a time */
  picked: string | null;
}>;

/** Several series by that name: the line opens them */
export function WhichSeriesLine({
  handlers,
  item,
  onToggle,
  picked,
}: PickProps) {
  const open = picked === item.key;
  const { notFound, pickCandidate } = handlers;
  const toggle = useCallback(() => onToggle(item.key), [item.key, onToggle]);
  const skip = useCallback(() => notFound.onSkip(item), [item, notFound]);
  const pick = useCallback(
    (candidate: SeriesCandidate) => pickCandidate(item, candidate),
    [item, pickCandidate],
  );
  const line = (
    <ReviewPickLine
      count={item.indexes.length}
      onPress={toggle}
      open={open}
      title={item.title}
    />
  );
  return (
    <ReviewEntry
      itemKey={item.key}
      line={line}
      onSkip={skip}
      title={item.title}
    >
      {open ? (
        <div className={CHIPS}>
          {item.candidates.map((candidate) => (
            <OptionChip key={candidate.id} onPick={pick} value={candidate}>
              {candidateLabel(candidate, item.query)}
            </OptionChip>
          ))}
        </div>
      ) : null}
    </ReviewEntry>
  );
}

/** Nothing by that name: the line opens its search, or its series' episodes */
export function NotFoundLine({ handlers, item, onToggle, picked }: PickProps) {
  const open = picked === item.key;
  const { notFound } = handlers;
  const box = useRef<HTMLInputElement>(null);
  const toggle = useCallback(() => {
    flushSync(() => onToggle(item.key));
    box.current?.focus({ preventScroll: true });
  }, [item.key, onToggle]);
  const skip = useCallback(() => notFound.onSkip(item), [item, notFound]);
  const pickSeries = useCallback(
    (series: SearchShow) => notFound.onPickShow(item, series),
    [item, notFound],
  );
  const pickEpisode = useCallback(
    (episode: EpisodeOption) => notFound.onPickEpisode(item, episode),
    [item, notFound],
  );
  const episodes = item.series === null ? [] : item.episodes;
  const line = (
    <ReviewPickLine
      count={item.indexes.length}
      onPress={toggle}
      open={open}
      title={item.title}
    />
  );
  const options =
    episodes.length > 0 ? (
      <>
        <p className={EXPECTS}>{whichEpisodeLine(item)}</p>
        <div className={CHIPS}>
          {episodes.map((episode) => (
            <OptionChip
              key={`${episode.seasonNumber}-${episode.episodeNumber}`}
              onPick={pickEpisode}
              value={episode}
            >
              {episodeChipLabel(episode)}
            </OptionChip>
          ))}
        </div>
      </>
    ) : (
      <ManualSearch inputRef={box} onPick={pickSeries} query={item.query} />
    );
  return (
    <ReviewEntry
      itemKey={item.key}
      line={line}
      onSkip={skip}
      title={item.title}
    >
      {open ? options : null}
    </ReviewEntry>
  );
}
