'use client';

import type { AppConnectionCard } from '@tvseri.es/schemas';

import cn from '@/lib/cn';
import { countsLine } from '@/lib/connections/serviceSync';
import LocalMoment from '../LocalMoment';
import { useManualSync } from '../ManualSyncContext';
import PageSyncNow from './PageSyncNow';
import { GROUP, LINE, ROW, TITLE } from './pageGroups';
import SinceText from './SinceText';

type Sync = NonNullable<AppConnectionCard['sync']>;

/** A line of numbers that change: equal-width digits */
const NUMBERS = cn(LINE, 'tabular-nums');

/**
 * A pass page's Sync group (`passes-spec` §1.3, items 2 and 3): the last
 * sync, what a run is doing or why it stopped, a finished run's counts, Sync
 * now; then how far back the first sync read. That row has no picker: only
 * a first sync takes a day.
 */
export default function PageSyncGroup({
  since,
  sync,
  syncNow,
  syncing,
}: Readonly<{
  /** How far back the first sync read (`pageSince`); null when not known */
  since: Readonly<{ at: number | null; line: string; title: string }> | null;
  sync: Sync;
  syncNow: boolean;
  syncing: boolean;
}>) {
  const { last, lead } = sync;
  // A run under way says what it is doing (`lead`); its counts once it ends
  const counts =
    sync.running === null ? countsLine(sync.counts, sync.series) : '';
  // A manual-sync service this browser can't sync: what's needed gets a
  // row of its own under the last sync (`PageSyncNow`)
  const manual = useManualSync();
  const needs =
    manual !== null &&
    manual.extension !== 'present' &&
    manual.extension !== 'checking';
  return (
    <section className={GROUP}>
      <div className={ROW}>
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className={TITLE}>{sync.title}</h3>
          {last ? (
            <p className={LINE}>
              <LocalMoment
                at={last.at}
                prefix={last.prefix}
                style={last.style}
              />
            </p>
          ) : null}
          {lead ? <p className={LINE}>{lead}</p> : null}
          {counts ? <p className={NUMBERS}>{counts}</p> : null}
        </div>
        {syncNow && !needs ? <PageSyncNow syncing={syncing} /> : null}
      </div>
      {syncNow && needs ? (
        <div className="py-4">
          <PageSyncNow syncing={syncing} />
        </div>
      ) : null}
      {since ? (
        <div className={ROW}>
          <div className="flex min-w-0 flex-col">
            <h4 className={TITLE}>{since.title}</h4>
            <p className={NUMBERS}>
              <SinceText since={since} />
            </p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
