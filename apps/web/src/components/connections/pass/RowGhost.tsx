import AppTile from '@/components/brand/AppTile';
import { APP_NAMES } from '@/components/brand/appNames';
import { TextLine } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import type { AppBrand } from '@/lib/connections/services';

/** A row's box (`AppRow`): the row that replaces the ghost is as tall */
export const ROW_BOX = 'flex min-h-16 w-full items-center gap-3.5 px-3.5 py-2';

const STATUS = <TextLine className="text-meta" width="w-28" />;

/**
 * Apart from the pass's ghosts, whose parts the welcome's first load can do
 * without. An app's row while its state loads (`AppRow`): a service, or Plex. Its tile and name
 * are known; with no service, the order is what's loading, so nothing is
 * named. The status is a ghost, never "Not connected".
 */
export function ServiceRowGhost({
  service = null,
}: Readonly<{ service?: AppBrand | null }>) {
  const tile =
    service === null ? (
      <span
        className={cn(
          'size-10 shrink-0 rounded-[27.5%] md:size-11 md:rounded-12',
          GHOST_FILL,
        )}
      />
    ) : (
      <AppTile app={service} size="row" />
    );
  const name =
    service === null ? (
      <TextLine className="text-[15px]/5.5" width="w-24" />
    ) : (
      <span className="truncate text-[15px]/5.5 font-medium">
        {APP_NAMES[service]}
      </span>
    );
  return (
    <div className={ROW_BOX}>
      {tile}
      <span className="flex min-w-0 flex-1 flex-col">
        {name}
        {STATUS}
      </span>
    </div>
  );
}
