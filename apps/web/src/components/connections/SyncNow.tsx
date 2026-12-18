'use client';

import { use, useCallback, useTransition } from 'react';

import Button from '@/components/ui/button/Button';
import { refreshGlyph } from '@/components/ui/icon/glyphs';
import { showToast } from '@/components/ui/toast/showToast';
import { syncConnection } from '@/lib/connections/actions';
import { MD_BUTTON } from '@/lib/connections/appButtons';
import { appErrorText } from '@/lib/connections/appState';
import type { SyncScopeChoice } from '@/lib/connections/syncScope';
import { useManualSync } from './ManualSyncContext';
import { useConnectedService } from './ServiceContext';
import { SyncStartContext } from './SyncStartContext';

/**
 * `scope` (the first sync's How far back) becomes the request's `since`. A
 * manual-sync service's goes through the extension, which renews the sign-in
 * first; while this browser is checked for it, the button waits.
 */
export default function SyncNow({
  className,
  describedBy,
  scope,
  syncing,
  variant = 'tonal',
  wordsClass,
}: Readonly<{
  className?: string;
  /** The line under it saying when it can go again */
  describedBy?: string;
  scope: (() => SyncScopeChoice) | null;
  syncing: boolean;
  /** `primary`: the pass's own Sync now, white on its ground; `tonal` in its bar */
  variant?: 'primary' | 'tonal';
  /** Its words step aside where there's no room for them */
  wordsClass?: string;
}>) {
  const { id, name } = useConnectedService();
  const manual = useManualSync();
  const started = use(SyncStartContext);
  const [pending, startTransition] = useTransition();
  const sync = useCallback(() => {
    const chosen = scope?.();
    const since =
      chosen === undefined || chosen.kind !== 'since' ? null : chosen.since;
    if (manual) {
      manual.sync(since);
      return;
    }
    startTransition(async () => {
      started();
      const body = chosen === undefined ? undefined : { since };
      const result = await syncConnection(id, body);
      if (!result.ok) {
        showToast({ title: appErrorText(name)[result.error], tone: 'error' });
      }
    });
  }, [id, manual, name, scope, started]);
  // A running sync shows as the button's pending ring: one press is enough
  const busy = pending || syncing || manual?.pending === true;
  // The browser not known yet, or ten minutes not up since the last sync
  const waits =
    manual?.extension === 'checking' ||
    (manual !== null && manual.againAt !== null);
  return (
    <Button
      aria-describedby={describedBy}
      aria-disabled={waits || undefined}
      className={className ?? MD_BUTTON}
      icon={refreshGlyph}
      onClick={waits ? undefined : sync}
      pending={busy}
      variant={variant}
    >
      <span className={wordsClass}>Sync now</span>
    </Button>
  );
}
