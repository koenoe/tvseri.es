import { POPULAR_GRID_CLASS } from '@/components/services/popularStyles';
import Button from '@/components/ui/button/Button';
import { CARD_SURFACE } from '@/components/ui/card/cardStyles';
import { PULSE } from '@/components/ui/ghost/ghosts';
import { closeGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import useRouteRefresh from '@/lib/navigation/useRouteRefresh';
import { WELCOME_COPY } from '@/lib/welcome/copy';

import { SERVICE_SLOT_INDICES, serviceSlotClass } from '../../viewportFit';

const GHOST_GRID_CLASS = cn(POPULAR_GRID_CLASS, PULSE);

/** The picker's tiles while a region's services load, as many as fit */
export function ServiceGhostGrid() {
  return (
    <div aria-hidden="true" className={GHOST_GRID_CLASS}>
      {SERVICE_SLOT_INDICES.map((key) => {
        const ghostClass = cn(
          'flex flex-col items-center gap-2.5 px-2 py-4',
          CARD_SURFACE,
          serviceSlotClass(key),
        );
        return (
          <span className={ghostClass} key={key}>
            <span className={`size-14 rounded-12 ${GHOST_FILL}`} />
            <span className={`h-3 w-14 rounded-4 ${GHOST_FILL}`} />
          </span>
        );
      })}
    </div>
  );
}

/** The region's services didn't load: say so over the ghosts, with Retry */
export function RegionFailed() {
  const [retrying, retry] = useRouteRefresh();
  return (
    <div className="flex flex-col gap-5">
      <div
        className="flex flex-wrap items-center gap-3 rounded-14 bg-white/4 px-4 py-3.5"
        role="alert"
      >
        <Icon className="shrink-0 text-white/80" glyph={closeGlyph} size={16} />
        <p className="min-w-0 flex-1 text-body-sm text-white/80">
          {WELCOME_COPY.region.failed}
        </p>
        <Button onClick={retry} pending={retrying} size="sm" variant="tonal">
          {WELCOME_COPY.search.retry}
        </Button>
      </div>
      <ServiceGhostGrid />
    </div>
  );
}
