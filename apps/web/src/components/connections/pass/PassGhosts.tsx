import AppTile from '@/components/brand/AppTile';
import { APP_NAMES } from '@/components/brand/appNames';
import { TextLine } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import type { AppBrand } from '@/lib/connections/services';
import PassPlace from './PassPlace';

/** A row's box (`AppRow`): the row that replaces the ghost is as tall */
export const ROW_BOX = 'flex min-h-16 w-full items-center gap-3.5 px-3.5 py-2';

const STATUS = <TextLine className="text-meta" width="w-28" />;

/**
 * An app's row while its state loads (`AppRow`): a service, or Plex. Its tile and name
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

/**
 * A linked app's pass while its face loads, in the place the pass takes in
 * the wallet (`PassPlace`): in front, the head alone (the head-only pass,
 * `passes-spec` §1.1, 122); behind, its head and the stack's height under
 * it, as a pass behind is. Opaque (the page's ground under the ghost's
 * fill), so the stacked ghosts don't add up where they overlap. A plain
 * ground until its colours come. Unplaced (`placed={false}`), it stays in
 * the flow at 122: an error card sizes itself on it.
 */
export function PassGhost({
  placed = true,
  service,
}: Readonly<{ placed?: boolean; service: AppBrand }>) {
  const face = (
    <div className="h-full min-h-30.5 rounded-[22px] bg-page">
      <div className="h-full min-h-30.5 rounded-[22px] bg-white/5">
        <div className="grid h-24 grid-cols-[44px_minmax(0,1fr)] grid-rows-[44px_24px] gap-x-3 gap-y-1.5 px-4 pt-4">
          <AppTile app={service} size="pass" />
          <span className="self-center">
            <span className="block truncate text-title-3">
              {APP_NAMES[service]}
            </span>
          </span>
          <span className="col-span-2">{STATUS}</span>
        </div>
      </div>
    </div>
  );
  return placed ? (
    <PassPlace ghost id={service}>
      {face}
    </PassPlace>
  ) : (
    face
  );
}
