import type { ReactNode } from 'react';
import AppTile from '@/components/brand/AppTile';
import { APP_NAMES } from '@/components/brand/appNames';
import { Ghost, TextLine } from '@/components/ui/ghost/ghosts';
import type { AppBrand } from '@/lib/connections/services';
import { LiveZoneGhost } from './LiveZone';
import PassPlace from './PassPlace';
import { EARLIER_LINE, EARLIER_ROW, TITLE } from './pageGroups';

const STATUS = <TextLine className="text-meta" width="w-28" />;

/** A neutral pass, opaque: the stack's lie over each other */
export function GhostBox({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="@container/pass h-full min-h-23.5 rounded-[22px] bg-page">
      <div className="h-full min-h-23.5 rounded-[22px] bg-white/5 shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_-8px_20px_-12px_rgb(0_0_0/0.6)]">
        {children}
      </div>
    </div>
  );
}

/**
 * A pass still to come: its head, 72, and `face`, the whole live face, where
 * that shows. No service's colours before the services are known. `app`:
 * known, so named at once.
 */
export function GhostPass({
  app = null,
  face = false,
}: Readonly<{ app?: AppBrand | null; face?: boolean }>) {
  const tile =
    app === null ? (
      <Ghost className="size-11 rounded-12" />
    ) : (
      <AppTile app={app} size="pass" />
    );
  const name =
    app === null ? (
      <TextLine className="text-title-3" width="w-24" />
    ) : (
      <span className="truncate text-title-3">{APP_NAMES[app]}</span>
    );
  return (
    <GhostBox>
      <div className="grid h-18 grid-cols-[44px_minmax(0,1fr)] items-center gap-x-4 px-4">
        {tile}
        <span className="flex min-w-0 flex-col">
          {name}
          {STATUS}
        </span>
      </div>
      {face ? <LiveZoneGhost /> : null}
    </GhostBox>
  );
}

/**
 * A linked app's pass while its face loads, in the place the pass takes in
 * the stack (`PassPlace`)
 */
export function PassGhost({ service }: Readonly<{ service: AppBrand }>) {
  return (
    <PassPlace ghost id={service}>
      <GhostPass app={service} />
    </PassPlace>
  );
}

const ROWS = ['w-28', 'w-36', 'w-24'] as const;

/**
 * A pass opened by a link, before anything is read: its bar, the whole pass,
 * then its blocks (`OpenedPass`, `EarlierBlock`, `PageSyncGroup`), in their
 * places
 */
export function OpenedGhost() {
  return (
    <>
      {/* Not Sync now: only an admin, or a first sync, has it */}
      <Ghost className="size-11 rounded-full" />
      <div className="mt-5">
        <GhostPass face />
      </div>
      <div className="mt-3 flex flex-col gap-3">
        <div className="rounded-20 bg-white/5 p-4">
          <TextLine className={TITLE} width="w-16" />
          {ROWS.map((title) => (
            <div className={EARLIER_ROW} key={title}>
              <Ghost className="h-13.5 w-9 rounded-6" />
              <span className="flex min-w-0 flex-col">
                <span className={EARLIER_LINE}>
                  <TextLine className="text-[15px]/5.5" width={title} />
                  <TextLine className="text-meta" width="w-8" />
                </span>
                <span className="mt-0.5 flex items-center gap-2">
                  <Ghost className="h-5 w-12 rounded-4" />
                  <TextLine className="text-[13px]/4.5" width="w-24" />
                </span>
              </span>
            </div>
          ))}
          <Ghost className="mt-3 h-11 rounded-full" />
        </div>
        <div className="rounded-20 bg-white/5 p-4">
          <TextLine className={TITLE} width="w-12" />
          <TextLine className="mt-1 text-meta" width="w-56" />
          <TextLine className="text-meta" width="w-40" />
        </div>
      </div>
    </>
  );
}
