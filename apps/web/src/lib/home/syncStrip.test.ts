import type { ConnectionService, ConnectionSummary } from '@tvseri.es/schemas';
import { CONNECTION_PROVIDERS } from '@tvseri.es/utils';
import { describe, expect, it } from 'vitest';

import { countTail, planSyncStrip, syncStripParts } from './syncStrip';

const NOW = Date.UTC(2026, 11, 8, 15, 0);
const HOUR = 60 * 60 * 1000;

type Sync = NonNullable<ConnectionSummary['sync']>;

const run = (overrides: Partial<Sync> = {}): Sync => ({
  error: null,
  films: 0,
  finishedAt: null,
  nightly: false,
  notThisShow: 0,
  requestedAt: NOW - HOUR,
  since: Date.UTC(2026, 8, 8),
  skipped: 3,
  stalled: false,
  state: 'running',
  unresolved: 0,
  unresolvedOverflow: 0,
  written: 9,
  ...overrides,
});

const link = (
  service: ConnectionService,
  overrides: Partial<ConnectionSummary> = {},
): ConnectionSummary => ({
  lastSyncedAt: null,
  profileName: 'Robin',
  service,
  status: 'ok',
  sync: run(),
  unresolvedCount: 0,
  ...overrides,
});

const done = (finishedAt: number, overrides: Partial<Sync> = {}) =>
  link('netflix', {
    lastSyncedAt: finishedAt,
    sync: run({
      finishedAt,
      series: 3,
      state: 'ok',
      written: 12,
      ...overrides,
    }),
  });

describe('planSyncStrip', () => {
  it('shows a first sync under way, with what it brought in so far', () => {
    expect(planSyncStrip({ connections: [link('netflix')], now: NOW })).toEqual(
      {
        count: 9,
        kind: 'running',
        running: NOW - HOUR,
        series: null,
        service: 'netflix',
      },
    );
  });

  it('says a first sync is done for the rest of its UTC day, then nothing', () => {
    const finished = Date.UTC(2026, 11, 8, 1, 0);
    expect(planSyncStrip({ connections: [done(finished)], now: NOW })).toEqual({
      count: 12,
      kind: 'first-done',
      running: null,
      series: 3,
      service: 'netflix',
    });
    const yesterday = Date.UTC(2026, 11, 7, 23, 0);
    expect(
      planSyncStrip({ connections: [done(yesterday)], now: NOW }),
    ).toBeNull();
  });

  it('goes once closed; a first sync done after that shows, and one under way always does', () => {
    const connections = [done(NOW - HOUR)];
    const closed = { closedAt: NOW - HOUR / 2, connections, now: NOW };
    expect(planSyncStrip(closed)).toBeNull();
    expect(planSyncStrip({ ...closed, closedAt: NOW - 2 * HOUR })?.kind).toBe(
      'first-done',
    );
    expect(
      planSyncStrip({
        ...closed,
        connections: [...connections, link('prime')],
      }),
    ).toMatchObject({ kind: 'running', service: 'prime' });
  });

  it('never shows a later run: only the first sync has a How far back', () => {
    const nightly = done(NOW - HOUR, { nightly: true, since: undefined });
    expect(planSyncStrip({ connections: [nightly], now: NOW })).toBeNull();
    const later = link('netflix', {
      lastSyncedAt: NOW - 30 * HOUR,
      sync: run({ since: undefined }),
    });
    expect(planSyncStrip({ connections: [later], now: NOW })).toBeNull();
  });

  it('shows nothing for a first sync that stopped or failed', () => {
    const stalled = link('netflix', { sync: run({ stalled: true }) });
    const failed = link('netflix', {
      sync: run({ error: 'changed', finishedAt: NOW, state: 'failed' }),
    });
    expect(
      planSyncStrip({ connections: [stalled, failed], now: NOW }),
    ).toBeNull();
  });

  it('takes a running first sync over one done, in Your services’ order', () => {
    const prime = link('prime');
    const bbc = link('bbc');
    const connections = [done(NOW - HOUR), bbc, prime];
    const providers = [CONNECTION_PROVIDERS.prime, CONNECTION_PROVIDERS.bbc];
    expect(planSyncStrip({ connections, now: NOW, providers })?.service).toBe(
      'prime',
    );
  });
});

describe('syncStripParts', () => {
  it('words a run under way', () => {
    expect(
      syncStripParts({
        count: 9,
        kind: 'running',
        running: NOW,
        series: null,
        service: 'netflix',
      }),
    ).toEqual({
      line: [
        { kind: 'strong', text: '9 episodes' },
        { kind: 'text', text: ' so far' },
      ],
      title: [
        { kind: 'strong', text: 'Netflix' },
        { kind: 'text', text: ' is bringing in your history' },
      ],
    });
  });

  it('words a first sync done, with its series when they were counted', () => {
    const plan = {
      count: 12,
      kind: 'first-done',
      running: null,
      series: 3,
      service: 'netflix',
    } as const;
    expect(syncStripParts(plan)).toEqual({
      line: [
        { kind: 'strong', text: '12 episodes' },
        { kind: 'text', text: ' from 3 series' },
      ],
      title: [
        { kind: 'strong', text: 'Netflix' },
        { kind: 'sep', text: ' · ' },
        { kind: 'text', text: 'first sync done' },
      ],
    });
    // a run from before series were counted says only its episodes
    expect(syncStripParts({ ...plan, count: 1, series: null }).line).toEqual([
      { kind: 'strong', text: '1 episode' },
    ]);
  });
});

describe('countTail', () => {
  it('gives the words after the count, so the count alone can roll', () => {
    expect(countTail('9 episodes', 9)).toBe(' episodes');
    expect(countTail('1,204 episodes', 1204)).toBe(' episodes');
  });

  it('gives null for a part that doesn’t start with the count', () => {
    expect(countTail('Netflix', 9)).toBeNull();
    expect(countTail('19 episodes', 9)).toBeNull();
    expect(countTail('9', 9)).toBeNull();
  });
});
