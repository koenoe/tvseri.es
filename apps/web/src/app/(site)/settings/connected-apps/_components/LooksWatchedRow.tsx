import Button from '@/components/ui/button/Button';
import { checkGlyph } from '@/components/ui/icon/glyphs';

import { keepFocusInItem } from '../../_components/problems/itemFocus';
import { ProblemItemFrame } from '../../_components/problems/ProblemGroup';
import { SMALL_BUTTON } from '../../_components/problems/styles';
import type { LooksWatchedItem } from '../_lib/serviceReview';

/** Each suggestion is one entry, as the review list counts them */
const ONE_ENTRY = '1 entry';

/**
 * "This City Is Ours · S02E02 / Looks watched: you started episode 3 after
 * it", then Mark watched or Skip. The buttons carry the episode in their
 * names: a list of them reads as more than "Mark watched, Mark watched".
 */
export default function LooksWatchedRow({
  item,
  onMark,
  onSkip,
}: Readonly<{
  item: LooksWatchedItem;
  onMark: (item: LooksWatchedItem) => void;
  onSkip: (item: LooksWatchedItem) => void;
}>) {
  const mark = () => keepFocusInItem(() => onMark(item));
  const skip = () => keepFocusInItem(() => onSkip(item));
  const markName = `Mark watched: ${item.title}`;
  const skipName = `Skip: ${item.title}`;
  return (
    <ProblemItemFrame
      count={ONE_ENTRY}
      itemKey={item.key}
      title={item.title}
      why={item.why}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button
          aria-label={markName}
          className={SMALL_BUTTON}
          icon={checkGlyph}
          iconSize={13}
          onClick={mark}
          size="xs"
          variant="tonal"
        >
          <span className="text-body-sm">Mark watched</span>
        </Button>
        <Button
          aria-label={skipName}
          className={SMALL_BUTTON}
          onClick={skip}
          size="xs"
          variant="quiet"
        >
          <span className="text-body-sm">Skip</span>
        </Button>
      </div>
    </ProblemItemFrame>
  );
}
