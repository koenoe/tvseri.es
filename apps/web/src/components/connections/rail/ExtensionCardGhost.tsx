import LineSkeleton from '@/components/connections/LineSkeleton';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { EXTENSION_WORDS } from '@/lib/extension/extensionWords';

import { CardHead, EXTENSION_MARK, RAIL_CARD_SLIM } from './cardParts';
import MissingExtensionCard from './MissingExtensionCard';

const DOT = cn('size-7 shrink-0 rounded-full', GHOST_FILL);

/** One of the two, by the pre-paint hint (`data-extension`, `htmlHints`) */
const SLIM = cn(RAIL_CARD_SLIM, '[html[data-extension=missing]_&]:hidden');
const MISSING = 'hidden [html[data-extension=missing]_&]:block';
const missingCard = <MissingExtensionCard />;

/**
 * The card before the ping answers: the installed card's own box and rows
 * (the most common answer), its line a bar, as `ExtensionStatusSkeleton`
 * draws the note's. Where the browser can't reach any extension (the
 * pre-paint hint), the missing card itself, out of reach until the answer
 * replaces it, so nothing under it moves.
 */
export default function ExtensionCardGhost() {
  const line = <LineSkeleton className="w-28" />;
  const dot = <span className={DOT} />;
  return (
    <>
      <div aria-hidden="true" className={SLIM}>
        <CardHead
          lead={EXTENSION_MARK}
          name={EXTENSION_WORDS.name}
          sub={line}
          trail={dot}
        />
      </div>
      <div aria-hidden="true" className={MISSING} inert>
        {missingCard}
      </div>
    </>
  );
}
