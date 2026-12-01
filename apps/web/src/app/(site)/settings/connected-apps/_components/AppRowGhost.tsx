import type { ReactNode } from 'react';
import { APP_TILE_CLASS } from '@/components/brand/AppTile';
import FoldLabel from '@/components/ui/fold/FoldLabel';
import { ButtonFace, Ghost, PULSE } from '@/components/ui/ghost/ghosts';
import cn from '@/lib/cn';
import AppRow from './AppRow';
import { APP_TOGGLE_CLASS } from './layout';
import { STATUS_GHOST } from './StatusGhost';

const TILE = <Ghost className={cn(APP_TILE_CLASS, PULSE)} />;
const STATUS_PULSE = cn('block', PULSE);
const LOADING_STATUS = <span className={STATUS_PULSE}>{STATUS_GHOST}</span>;
const TOGGLE = cn(APP_TOGGLE_CLASS, PULSE);

/**
 * An app's row while its status loads, in the same box: the tile's, the
 * name, a line for the status (or fixed status copy drawn as text), and the
 * toggle's face. Nothing on the right: what goes there is the state that's
 * loading. The name and fixed words stay still; the shapes of what's
 * loading pulse (`animate-ghost`). Inert, hidden from assistive tech.
 */
export default function AppRowGhost({
  name,
  status = LOADING_STATUS,
}: Readonly<{ name: string; status?: ReactNode }>) {
  return (
    <div aria-hidden="true" inert>
      <AppRow arrive={false} name={name} status={status} tile={TILE}>
        {/* Every row loads shut: the toggle's face reads Open */}
        <ButtonFace className={TOGGLE} size="md" variant="tonal">
          <FoldLabel label="Open" open={false} openLabel="Hide" size={13} />
        </ButtonFace>
      </AppRow>
    </div>
  );
}
