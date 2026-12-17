import type { SeriesCandidate } from '@tvseri.es/schemas';
import SwapIn from '@/components/motion/SwapIn';
import Button from '@/components/ui/button/Button';
import type { ProblemItem } from '@/lib/import/problems';
import { candidateLabel, PROBLEM_ITEM_WORDS } from '@/lib/import/problemWords';
import FixDone, { FixStatus } from './FixDone';
import type { Fix } from './fix';
import { keepFocusInItem } from './itemFocus';
import OptionChip from './OptionChip';
import { ProblemItemFrame } from './ProblemGroup';
import { SMALL_BUTTON } from './styles';

/**
 * Picking one sends its rows again with that series; nothing doubtful is ever
 * written by itself.
 */
export default function AmbiguousItem({
  count,
  fix,
  item,
  onPick,
  onSkip,
  onUndo,
}: Readonly<{
  /** "18 rows", "3 entries" */
  count: string;
  /** What became of it, in a list that keeps settled items (the import) */
  fix?: Fix;
  item: ProblemItem;
  onPick: (item: ProblemItem, candidate: SeriesCandidate) => void;
  onSkip: (item: ProblemItem) => void;
  /** Takes a kept fix back (the import) */
  onUndo?: (key: string) => void;
}>) {
  const undo = () => keepFocusInItem(() => onUndo?.(item.key));
  const skip = () => keepFocusInItem(() => onSkip(item));
  const pick = (candidate: SeriesCandidate) =>
    keepFocusInItem(() => onPick(item, candidate));
  return (
    <ProblemItemFrame
      count={count}
      itemKey={item.key}
      title={item.title}
      why={item.why}
    >
      <FixStatus fix={fix} title={item.title} />
      <SwapIn swapKey={fix ? 'done' : 'ask'}>
        {fix ? (
          <FixDone fix={fix} onUndo={undo} />
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-caption text-white/60 @max-2xl:basis-full">
              {PROBLEM_ITEM_WORDS.pickSeries}
            </span>
            {item.candidates.map((candidate) => (
              <OptionChip key={candidate.id} onPick={pick} value={candidate}>
                {candidateLabel(candidate, item.query)}
              </OptionChip>
            ))}
            <Button
              className={SMALL_BUTTON}
              onClick={skip}
              size="xs"
              variant="quiet"
            >
              <span className="text-body-sm">{PROBLEM_ITEM_WORDS.skip}</span>
            </Button>
          </div>
        )}
      </SwapIn>
    </ProblemItemFrame>
  );
}
