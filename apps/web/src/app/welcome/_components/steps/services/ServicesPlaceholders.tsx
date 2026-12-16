import Button from '@/components/ui/button/Button';
import { closeGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import useRouteRefresh from '@/lib/navigation/useRouteRefresh';
import { WELCOME_COPY } from '@/lib/welcome/copy';

import ServiceGhostGrid from './ServiceGhostGrid';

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
      <ServiceGhostGrid pulse />
    </div>
  );
}
