import { Ghost, TextLine } from '@/components/ui/ghost/ghosts';
import cn from '@/lib/cn';

import { CAME_FROM_HEADING, CAME_FROM_ROW } from './cameFromStyles';
import JumpHeadingText from './JumpHeadingText';

const ROW = cn(CAME_FROM_ROW, 'gap-2.5 bg-white/5 pr-2.5 pl-3');

/**
 * Came from before its counts land (HS States 6): its heading and the
 * fold's 40px row in its own box (a logo dot, the label, the count), never
 * a row to press that isn't ready
 */
export default function CameFromGhost() {
  return (
    <div aria-hidden="true" className="mb-6 animate-ghost">
      <div className={CAME_FROM_HEADING}>
        <JumpHeadingText title="Came from" />
      </div>
      <div className={ROW}>
        <Ghost className="size-4 rounded-full" />
        <TextLine className="text-body-sm" width="w-20" />
        <TextLine className="ml-auto text-meta" width="w-10" />
      </div>
    </div>
  );
}
