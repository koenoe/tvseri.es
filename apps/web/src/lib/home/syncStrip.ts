import type { ConnectionService, ConnectionSummary } from '@tvseri.es/schemas';
import { APP_NAMES, formatGrouped, plural } from '@tvseri.es/utils';
import { isSyncing } from '@/lib/connections/syncState';

import { orderConnections } from './connectionOrder';
import type { WordsPart } from './syncNoteWords';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A first sync on Home (`passes-spec` §1.5): the pass's own edge while the
 * run brings the history in, then "first sync done" for the rest of that
 * UTC day, unless the member closed it (`firstSyncClosedAt`); after it, the
 * sync note's "Last night" takes over. Only a first sync has a How far back
 * (`since`), so a nightly run never shows here.
 */
export type SyncStripPlan = Readonly<{
  /** The episodes it brought in so far */
  count: number;
  kind: 'first-done' | 'running';
  /** When the run was asked for, while it runs; null once done */
  running: number | null;
  /** The series they're of; null on a run from before they were counted */
  series: number | null;
  service: ConnectionService;
}>;

type Sync = NonNullable<ConnectionSummary['sync']>;

const isFirst = (sync: Sync) => sync.since !== undefined;

const dayStart = (at: number) => at - (at % DAY_MS);

const planOf = (
  service: ConnectionService,
  sync: Sync,
  kind: SyncStripPlan['kind'],
): SyncStripPlan => ({
  count: sync.written,
  kind,
  running: kind === 'running' ? sync.requestedAt : null,
  series: sync.series ?? null,
  service,
});

export function planSyncStrip({
  closedAt = 0,
  connections,
  now,
  providers = [],
}: Readonly<{
  /** When the member last closed one that was done */
  closedAt?: number;
  connections: ReadonlyArray<ConnectionSummary>;
  now: number;
  /** Your services, in their order: the first of several wins */
  providers?: ReadonlyArray<Readonly<{ id: number; name: string }>>;
}>): SyncStripPlan | null {
  const firsts = orderConnections(connections, providers).flatMap(
    ({ service, sync }) => (sync && isFirst(sync) ? [{ service, sync }] : []),
  );
  const running = firsts.find(({ sync }) => isSyncing(sync));
  if (running) {
    return planOf(running.service, running.sync, 'running');
  }
  const today = dayStart(now);
  const done = firsts.find(
    ({ sync }) =>
      sync.state === 'ok' &&
      sync.finishedAt !== null &&
      sync.finishedAt > closedAt &&
      dayStart(sync.finishedAt) === today,
  );
  return done ? planOf(done.service, done.sync, 'first-done') : null;
}

/** The strip's two lines: the service and where its first sync stands, then what it brought in */
export function syncStripParts(plan: SyncStripPlan): Readonly<{
  line: ReadonlyArray<WordsPart>;
  title: ReadonlyArray<WordsPart>;
}> {
  const name = APP_NAMES[plan.service];
  const episodes: WordsPart = {
    kind: 'strong',
    text: plural(plan.count, 'episode'),
  };
  if (plan.kind === 'running') {
    return {
      line: [episodes, { kind: 'text', text: ' so far' }],
      title: [
        { kind: 'strong', text: name },
        { kind: 'text', text: ' is bringing in your history' },
      ],
    };
  }
  return {
    line:
      plan.series === null
        ? [episodes]
        : [
            episodes,
            { kind: 'text', text: ` from ${plural(plan.series, 'series')}` },
          ],
    title: [
      { kind: 'strong', text: name },
      { kind: 'sep', text: ' · ' },
      { kind: 'text', text: 'first sync done' },
    ],
  };
}

/**
 * The words after the count in a part that starts with it ("9 episodes" →
 * " episodes"), so a client rolls the number alone; null for any other part
 */
export function countTail(text: string, count: number): string | null {
  const lead = `${formatGrouped(count)} `;
  return text.startsWith(lead) ? text.slice(lead.length - 1) : null;
}
