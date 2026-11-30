/**
 * The hot path: what one warm API instance still does per request once
 * every cache it reads is filled. One instance, no CloudFront, no upstream
 * latency, the in-memory DynamoDB. The rig has no I/O latency, so its
 * counts are what carries over to production: DynamoDB commands, DynamoDB
 * round trips (commands sent only after an earlier one answered, as
 * test/readRounds.ts counts them) and upstream calls per request. Its
 * timings are the API's CPU plus the doubles', a rough guide only.
 *
 *   LOAD_SCENARIO=hot pnpm --filter @tvseri.es/load-rig load
 *   LOAD_HOT_ROUNDS=20 …
 *
 * Output: one JSON line on stdout (and LOAD_OUT), per path pattern.
 */
import { appendFileSync } from 'node:fs';
import { isoWeekOf } from '@tvseri.es/utils';
import { describe, it, vi } from 'vitest';

import { db } from '../../../apps/api/test/db';
import {
  fakeFetch,
  resetHttp,
  setUpstreamConditions,
} from '../../../apps/api/test/fakeHttp';
import { seedLibrary, seedWatched } from '../../../apps/api/test/library';
import { seedUser } from '../../../apps/api/test/seed';
import { createFleet } from './fleet';
import { type Call, homePage, personPage, showPage } from './mix';
import { castOf, installSyntheticUpstream } from './upstream';

const env = (name: string, fallback: number) => {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

const ROUNDS = env('LOAD_HOT_ROUNDS', 20);
const SHOWS = 12;
const START = Date.parse('2026-11-13T23:20:00Z');
const USER = '01JLOADHOTUSER000000000001';
const IN_PROGRESS = [1, 2, 3, 4, 5, 6];
const WATCHED: ReadonlyArray<readonly [number, number]> = [
  [1, 1],
  [1, 2],
];

const percentile = (values: ReadonlyArray<number>, p: number) => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return (
    sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 0
  );
};

const round2 = (value: number) => Math.round(value * 100) / 100;

const mean = (values: ReadonlyArray<number>) =>
  round2(values.reduce((sum, value) => sum + value, 0) / values.length);

/** Per path pattern (`/series/:id/credits`) */
const kindOf = (call: Call) =>
  (call.path.split('?')[0] ?? call.path).replace(/\/\d+/g, '/:id');

const calls = (date: string, week: string): ReadonlyArray<Call> => {
  const shows = Array.from({ length: SHOWS }, (_, index) => index + 1);
  return [
    ...homePage(date, week),
    ...shows.flatMap((id) => showPage(id)),
    ...shows.flatMap((id) =>
      castOf(id)
        .slice(0, 2)
        .flatMap((personId) => personPage(personId)),
    ),
    ...[
      '/me/overview?view=up-next',
      `/me/home/because-you-watched?date=${date}`,
      `/me/home/if-you-liked?date=${date}`,
      '/me/home/more-genre',
      '/me/overview',
      `/me/person/${castOf(1)[0]}/watched`,
    ].map((path) => ({ as: USER, kind: 'me', path })),
  ];
};

/** The viewer as the watched stream leaves them: items and per-show summaries */
const seedViewer = async () => {
  seedUser({ country: 'US', id: USER });
  seedLibrary(USER, { IN_PROGRESS, WATCHLIST: [7, 8, 9] });
  const { writeRollup } = await import('@/lib/rollups');
  for (const seriesId of IN_PROGRESS) {
    seedWatched(USER, seriesId, WATCHED);
    await writeRollup(
      USER,
      seriesId,
      WATCHED.map(([seasonNumber, episodeNumber], index) => ({
        episodeNumber,
        seasonNumber,
        watchedAt: Date.parse('2026-11-10T20:00:00Z') + index * 1000,
      })),
      START,
    );
  }
};

const runHot = async () => {
  db.reset();
  resetHttp();
  installSyntheticUpstream();
  setUpstreamConditions({});
  vi.useFakeTimers({ now: START, shouldAdvanceTime: true, toFake: ['Date'] });

  let upstreamCalls = 0;
  vi.stubGlobal('fetch', (...args: Parameters<typeof fakeFetch>) => {
    upstreamCalls++;
    return fakeFetch(...args);
  });

  let dynamoCommands = 0;
  // Only in the last pass: every answer is held back a macrotask, so
  // commands sent together are all in flight before the first one answers
  let holdAnswers = false;
  let answered = 0;
  let rounds = 0;
  const send = db.send.bind(db);
  vi.spyOn(db, 'send').mockImplementation(
    async (command: Parameters<typeof db.send>[0]) => {
      dynamoCommands++;
      const round = answered + 1;
      rounds = Math.max(rounds, round);
      try {
        return await send(command);
      } finally {
        if (holdAnswers) {
          await new Promise((resolve) => setTimeout(resolve, 0));
          answered = Math.max(answered, round);
        }
      }
    },
  );

  await seedViewer();
  const fleet = await createFleet(1);
  fleet.warming(true);

  const date = new Date(START).toISOString().slice(0, 10);
  const list = calls(date, isoWeekOf(date));
  const request = (call: Call) => {
    const headers: Record<string, string> = { 'x-api-key': 'test-api-key' };
    if (call.as) headers.authorization = `Bearer test-token:${call.as}`;
    return fleet.handle(call.path, { headers, method: 'GET' });
  };

  // Two passes fill the Cache table and the instance's memory caches
  for (let pass = 0; pass < 2; pass++) {
    for (const call of list) await request(call);
  }

  type Sample = Readonly<{ ms: number; dynamo: number; upstream: number }>;
  const byKind = new Map<string, Sample[]>();
  const failures = new Map<number, number>();
  const measuredFrom = performance.now();
  for (let round = 0; round < ROUNDS; round++) {
    for (const call of list) {
      const dynamoBefore = dynamoCommands;
      const upstreamBefore = upstreamCalls;
      const started = performance.now();
      const answer = await request(call);
      const ms = performance.now() - started;
      if (answer.status >= 400) {
        failures.set(answer.status, (failures.get(answer.status) ?? 0) + 1);
      }
      const kind = kindOf(call);
      const samples = byKind.get(kind) ?? [];
      samples.push({
        dynamo: dynamoCommands - dynamoBefore,
        ms,
        upstream: upstreamCalls - upstreamBefore,
      });
      byKind.set(kind, samples);
    }
  }
  const elapsed = (performance.now() - measuredFrom) / 1000;
  const all = [...byKind.values()].flat();

  holdAnswers = true;
  const roundsByKind = new Map<string, number>();
  for (const call of list) {
    answered = 0;
    rounds = 0;
    await request(call);
    const kind = kindOf(call);
    roundsByKind.set(kind, Math.max(roundsByKind.get(kind) ?? 0, rounds));
  }

  const report = {
    commit: process.env.LOAD_LABEL ?? 'unlabelled',
    dynamoPerRequest: mean(all.map((sample) => sample.dynamo)),
    dynamoRoundsSum: [...roundsByKind.values()].reduce((a, b) => a + b, 0),
    failures: Object.fromEntries(failures),
    kinds: Object.fromEntries(
      [...byKind].map(([kind, samples]) => [
        kind,
        {
          dynamoPerRequest: mean(samples.map((sample) => sample.dynamo)),
          dynamoRounds: roundsByKind.get(kind) ?? 0,
          p50Ms: round2(
            percentile(
              samples.map((sample) => sample.ms),
              0.5,
            ),
          ),
          upstreamPerRequest: mean(samples.map((sample) => sample.upstream)),
        },
      ]),
    ),
    p50Ms: round2(
      percentile(
        all.map((sample) => sample.ms),
        0.5,
      ),
    ),
    p99Ms: round2(
      percentile(
        all.map((sample) => sample.ms),
        0.99,
      ),
    ),
    requests: all.length,
    requestsPerSecond: Math.round(all.length / elapsed),
    scenario: 'hot',
    upstreamPerRequest: mean(all.map((sample) => sample.upstream)),
  };
  const line = JSON.stringify(report);
  console.log(line);
  if (process.env.LOAD_OUT) {
    appendFileSync(process.env.LOAD_OUT, `${line}\n`);
  }
  vi.useRealTimers();
};

describe.runIf((process.env.LOAD_SCENARIO ?? '').split(',').includes('hot'))(
  'hot path',
  () => {
    it('hot', runHot, 600_000);
  },
);
