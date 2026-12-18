'use client';

import type { AppConnectionCard } from '@tvseri.es/schemas';

import { countsLine } from '@/lib/connections/serviceSync';
import LocalMoment from '../LocalMoment';
import { useManualSync } from '../ManualSyncContext';
import ServiceConnectActions from '../ServiceConnectActions';
import SyncNow from '../SyncNow';
import { BAR_BUTTON } from './OpenedPass';
import { BLOCK, LINE, TITLE } from './pageGroups';
import SinceText from './SinceText';

type Sync = NonNullable<AppConnectionCard['sync']>;

/** The disabled Sync now beside the reason: nothing to do on a press */
const noop = () => undefined;

const againId = (service: string) => `${service}-sync-again`;

/** A manual-sync service this browser can't sync yet: what it needs comes first */
const useNeeds = () => {
  const manual = useManualSync();
  return manual !== null &&
    manual.extension !== 'present' &&
    manual.extension !== 'checking'
    ? manual
    : null;
};

/**
 * Sync now in an opened pass's bar; nothing where this browser can't (its
 * Sync block says what it needs). `away`: no room for its words on a phone
 */
export function BarSyncNow({
  away,
  service,
  syncing,
}: Readonly<{ away: boolean; service: string; syncing: boolean }>) {
  const manual = useManualSync();
  const needs = useNeeds();
  if (needs) {
    return null;
  }
  const classes = away
    ? `${BAR_BUTTON} max-sm:w-11 max-sm:gap-0 max-sm:px-0 max-sm:has-[>svg:first-child]:pl-0`
    : BAR_BUTTON;
  const describedBy = manual?.againAt == null ? undefined : againId(service);
  return (
    <SyncNow
      className={classes}
      describedBy={describedBy}
      scope={null}
      syncing={syncing}
      wordsClass={away ? 'max-sm:sr-only' : undefined}
    />
  );
}

/**
 * An opened pass's Sync block: what the last sync brought, or why it
 * stopped, and how far back the first one read. When it ran is on the pass,
 * Sync now in the bar.
 */
export default function PageSyncGroup({
  service,
  signedOut,
  since,
  sync,
  syncNow,
}: Readonly<{
  service: string;
  signedOut: boolean;
  /** How far back the first sync read; null when not known */
  since: Readonly<{ at: number | null; line: string; title: string }> | null;
  sync: Sync;
  syncNow: boolean;
}>) {
  const manual = useManualSync();
  const needs = useNeeds();
  // Signed out, its face says why it stopped: how far back stays to be known
  const past = signedOut && since !== null;
  const title = past ? since.title : sync.title;
  const lead = past ? null : sync.lead;
  // A run under way says what it is doing (`lead`); its counts once it ends
  const counts =
    past || sync.running !== null ? '' : countsLine(sync.counts, sync.series);
  const againAt = needs ? null : (manual?.againAt ?? null);
  return (
    <section className={`${BLOCK} py-4`}>
      <h3 className={TITLE}>{title}</h3>
      <div className={`${LINE} mt-1 tabular-nums`}>
        {lead ? <p>{lead}</p> : null}
        {counts ? <p>{counts}</p> : null}
        {since ? (
          <p>
            <SinceText since={since} />
          </p>
        ) : null}
        {againAt === null ? null : (
          <p id={againId(service)}>
            <LocalMoment at={againAt} prefix="Again " style="at" />
          </p>
        )}
      </div>
      {syncNow && needs ? (
        <div className="mt-3">
          <ServiceConnectActions
            extension={needs.extension}
            label="Sync now"
            onConnect={noop}
            pending={false}
            verb="sync"
          />
        </div>
      ) : null}
    </section>
  );
}
