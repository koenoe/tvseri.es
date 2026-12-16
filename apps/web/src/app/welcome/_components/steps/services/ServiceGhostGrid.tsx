import { PICK_GRID_CLASS } from '@/components/services/popularStyles';
import { TILE_LOOK } from '@/components/services/ServiceTile';
import { PULSE, TextLine } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';

import { SERVICE_SLOT_INDICES, serviceSlotClass } from '../../viewportFit';

/** A picker tile's box (`ServiceTile`): its padding, logo and name's line */
const TILE = cn(
  'flex min-w-0 flex-col items-center gap-2 rounded-16 px-2 pt-4 pb-3',
  GHOST_FILL,
);
const LOGO = cn('size-14 shrink-0 rounded-14 max-md:size-11', GHOST_FILL);

/**
 * The picker's tiles before its services are known, as many as the viewport
 * fits: the step's placeholder and a region's load. `pulse` where it stands
 * alone; the page's skeleton pulses as one.
 */
export default function ServiceGhostGrid({
  pulse = false,
}: Readonly<{ pulse?: boolean }>) {
  const gridClass = cn(PICK_GRID_CLASS, pulse && PULSE);
  return (
    <div aria-hidden="true" className={gridClass}>
      {SERVICE_SLOT_INDICES.map((key) => {
        const tileClass = cn(TILE, serviceSlotClass(key));
        return (
          <span className={tileClass} key={key}>
            <span className={LOGO} />
            <TextLine className={TILE_LOOK.label} width="w-14 max-w-full" />
          </span>
        );
      })}
    </div>
  );
}
