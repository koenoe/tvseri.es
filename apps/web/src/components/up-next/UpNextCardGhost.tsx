import type { ReactNode } from 'react';

import Badge from '@/components/ui/button/Badge';
import { FLAT, TextLine } from '@/components/ui/ghost/ghosts';
import MetaRow from '@/components/ui/meta/MetaRow';
import { PROGRESS_TRACK } from '@/components/ui/progress/ProgressTrack';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import { titleArt } from '@/components/ui/title/titleArtSpec';
import cn from '@/lib/cn';

import {
  UP_NEXT_ACTIONS,
  UP_NEXT_BAR,
  UP_NEXT_BODY,
  UP_NEXT_BOX,
  UP_NEXT_EPISODE,
  UP_NEXT_FACTS,
  UP_NEXT_PROGRESS,
  UP_NEXT_START,
  UP_NEXT_TOP,
} from './upNextLayout';

const BOX = cn(UP_NEXT_BOX, GHOST_FILL);
const LOGO = cn(
  titleArt({ size: 'card', variant: 'hero' }).logo.box,
  GHOST_FILL,
  'rounded-8',
);
const BAR = cn(UP_NEXT_BAR, FLAT);
const PILL = cn(GHOST_FILL, 'h-7 w-52 max-w-full rounded-full md:h-8');

/**
 * In the card's own boxes (`upNextLayout.ts`). It carries the fill only: the
 * placeholder around it pulses once.
 */
export default function UpNextCardGhost({
  actions,
  className,
}: Readonly<{
  /** The controls' ghosts, top right (`ghostCircle`) */
  actions?: ReactNode;
  /** Its place in a grid (Home's, beside a first sync's strip) */
  className?: string;
}>) {
  const box = cn(BOX, className);
  return (
    <div className={box} data-placeholder="up-next-card">
      <div className={UP_NEXT_BODY}>
        <span className={LOGO} />
        <MetaRow className={UP_NEXT_FACTS} fit="drop">
          <TextLine className="text-meta" width="w-48 md:w-60" />
        </MetaRow>
        <div className={BAR}>
          <span className={UP_NEXT_EPISODE}>
            <Badge className="shrink-0" variant="code" />
            <TextLine className="text-title-3" width="w-32 md:w-40" />
          </span>
          <span className={UP_NEXT_PROGRESS}>
            <span className={PROGRESS_TRACK} />
            <TextLine className="text-caption" width="w-36" />
          </span>
        </div>
      </div>
      <div className={UP_NEXT_TOP}>
        <div className={UP_NEXT_START}>
          <span className={PILL} />
        </div>
        {actions ? <div className={UP_NEXT_ACTIONS}>{actions}</div> : null}
      </div>
    </div>
  );
}
