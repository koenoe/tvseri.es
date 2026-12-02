'use client';

import { type ConnectionStatus, isManualSync } from '@tvseri.es/schemas';
import { AnimatePresence } from 'motion/react';
import { useCallback, useId, useState, useTransition } from 'react';

import FoldPresence from '@/components/motion/FoldPresence';
import RollingNumber from '@/components/motion/RollingNumber';
import Button from '@/components/ui/button/Button';
import { refreshGlyph } from '@/components/ui/icon/glyphs';
import { showToast } from '@/components/ui/toast/showToast';

import LocalMoment from '../../_components/LocalMoment';
import { MD_BUTTON } from '../../_lib/appButtons';
import { appErrorText } from '../../_lib/appState';
import {
  isSyncing,
  type SyncLine,
  syncLine,
  syncResultLine,
} from '../../_lib/serviceSync';
import { defaultSince, type SyncScopeChoice } from '../_lib/syncScope';
import { syncConnection } from '../actions';
import { useManualSync } from './ManualSyncContext';
import FlashTarget from './motion/NeedsYouFlash';
import OptionRow from './OptionRow';
import { useReviewCount } from './reviewCount';
import { useConnectedService } from './ServiceContext';
import ServiceScopeRow from './ServiceScopeRow';
import useSyncRefresh from './useSyncRefresh';

/**
 * Queues a run now: the first sync, or an admin's (canSyncNow). `scope`
 * (the first sync's How far back) becomes the request's `since`. A
 * manual-sync service's goes through the extension, which renews the
 * sign-in first; while this browser is checked for it, the button waits.
 */
function SyncNow({
  describedBy,
  scope,
  syncing,
}: Readonly<{
  /** The line under it saying when it can go again */
  describedBy?: string;
  scope: (() => SyncScopeChoice) | null;
  syncing: boolean;
}>) {
  const { id, name } = useConnectedService();
  const manual = useManualSync();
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
      const body = chosen === undefined ? undefined : { since };
      const result = await syncConnection(id, body);
      if (!result.ok) {
        showToast({ title: appErrorText(name)[result.error], tone: 'error' });
      }
    });
  }, [id, manual, name, scope]);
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
      className={MD_BUTTON}
      icon={refreshGlyph}
      onClick={waits ? undefined : sync}
      pending={busy}
      variant="tonal"
    >
      Sync now
    </Button>
  );
}

/**
 * The line as drawn: its words, then each count rolling to its new value
 * (a running sync's, at each poll). Hidden from screen readers, which hear
 * the status region beside it instead.
 */
function SyncLineText({ line }: Readonly<{ line: SyncLine }>) {
  return (
    <span aria-hidden="true" className="block">
      {line.lead}
      {line.counts.map(({ count, key, words }, index) => (
        <span key={key}>
          {index > 0 || line.lead ? ' · ' : null}
          {count === null ? null : (
            <>
              <RollingNumber value={count} />{' '}
            </>
          )}
          {words}
        </span>
      ))}
    </span>
  );
}

/**
 * The scope row folds out with its own gap: it draws the gap under it
 * (`pb-4`) and takes the parent's back (`-mb-4`), so nothing jumps when it
 * has gone.
 */
const SCOPE_FOLD = '-mb-4';

/** Sync now with, while it waits, when it can go again under it */
const SYNC_CONTROL = 'flex shrink-0 flex-col items-end gap-1.5';

/** "Again today at 23:59": the caption, quiet, right under the button */
const AGAIN_LINE = 'text-caption text-white/60 tabular-nums';
const SCOPE_GAP = 'pb-4';

/**
 * The card's Sync row: when the last sync ran, what it did (or why it
 * failed, or that one is running, with its counts so far) and Sync now when
 * allowed. While a sync runs the card refreshes itself and its counts roll.
 * The result is a status region, so a screen reader hears it change; a
 * running sync's counts stay out of it, or every poll would be read out.
 * "How far back" folds away once the first sync is asked for, and the Last
 * sync line folds in when it has finished.
 */
export default function ServiceSyncRow({
  syncNow,
  lastSyncedAt,
  reconnecting = false,
  resumeFrom = null,
  sync,
  toReview,
  total = null,
}: Readonly<{
  syncNow: boolean;
  lastSyncedAt: number | null;
  /** The reconnect block above already says the service signed the link out */
  reconnecting?: boolean;
  /** Where the last connection's sync reached: the default day */
  resumeFrom?: number | null;
  sync: ConnectionStatus['sync'];
  /** The review list's open entries, as the server counted them */
  toReview?: number;
  /** The history's length, for Everything's line */
  total?: number | null;
}>) {
  const service = useConnectedService();
  const manual = useManualSync();
  const againAt = manual?.againAt ?? null;
  const syncing = isSyncing(sync);
  // A manual-sync service's Sync now needs the extension: without it the
  // body leads with what's missing instead (ServiceConnectedBody). Signed
  // out, it has no Sync now of its own (Connect again leads), and the
  // server's could only fail with no session to read
  const offered =
    syncNow &&
    (manual === null
      ? !isManualSync(service.id)
      : manual.extension === 'present' || manual.extension === 'checking');
  // Only a first sync not yet started asks how far back
  const asks = syncNow && lastSyncedAt === null && sync === null;
  const [scope, setScope] = useState<SyncScopeChoice | null>(null);
  const chosenScope = useCallback(
    (): SyncScopeChoice =>
      scope ?? { kind: 'since', since: defaultSince(Date.now(), resumeFrom) },
    [resumeFrom, scope],
  );
  useSyncRefresh(service.id, sync);
  // The list below as it stands (fixes before the server has them), else
  // the server's count; never what the run left, which goes stale
  const live = useReviewCount(service.id);
  const reviewCount =
    live ??
    (toReview === undefined
      ? undefined
      : toReview + (sync?.unresolvedOverflow ?? 0));
  const line = syncLine(service, sync, reconnecting, reviewCount);
  const spoken = syncing
    ? (line.lead ?? '')
    : syncResultLine(service, sync, reconnecting, reviewCount);
  const description = (
    <>
      <AnimatePresence initial={false}>
        {lastSyncedAt === null ? null : (
          <FoldPresence as="span" key="last">
            <LocalMoment at={lastSyncedAt} prefix="Last sync " style="at" />
          </FoldPresence>
        )}
      </AnimatePresence>
      <span className="sr-only" role="status">
        {spoken}
      </span>
      <SyncLineText line={line} />
    </>
  );
  const againId = useId();
  // When it can go again sits under the button it explains, not among the
  // lines about the last sync, and is the disabled button's description
  const again =
    againAt === null ? null : (
      <span className={AGAIN_LINE} id={againId}>
        <LocalMoment at={againAt} prefix="Again " style="at" />
      </span>
    );
  return (
    <>
      <AnimatePresence initial={false}>
        {asks ? (
          <FoldPresence className={SCOPE_FOLD} key="scope">
            <div className={SCOPE_GAP}>
              <ServiceScopeRow
                resumeFrom={resumeFrom}
                scope={scope}
                setScope={setScope}
                total={total}
              />
            </div>
          </FoldPresence>
        ) : null}
      </AnimatePresence>
      <OptionRow control="beside" description={description} title="Sync">
        {offered ? (
          // A first sync still to start is why the card opened on its own:
          // its one flash goes round Sync now
          <span className={SYNC_CONTROL}>
            <FlashTarget>
              <SyncNow
                describedBy={again ? againId : undefined}
                scope={asks ? chosenScope : null}
                syncing={syncing}
              />
            </FlashTarget>
            {again}
          </span>
        ) : null}
      </OptionRow>
    </>
  );
}
