import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { isFirstSignIn } from '@/auth/firstSignIn';
import {
  defaultSince,
  formatSinceButton,
  formatSinceChoice,
  type SinceChoice,
  type SyncScopeChoice,
  sinceChoices,
  sinceLine,
  sinceScope,
} from '@/lib/connections/syncScope';
import { countdownOf } from '@/lib/format/countdown';
import { formatMoment, type MomentStyle } from '@/lib/format/relativeTime';
import { formatWhen } from '@/lib/format/when';
import { memberSince } from '@/lib/profile/memberSince';
import { formatCountdown } from '@/lib/series/episodes/format';

import { CONTRACT_DIR } from './_lib/testing/contract';

/**
 * `contract/rules/relative-date/`: rules the native apps port. Words
 * that depend on "now" never ride in an answer (the app paints its last
 * answer again later); the answer carries the instant or the air day, and
 * the app words it by these rules, replaying each file in its own tests.
 * Each file is the real function run over a table here, so a change to a
 * rule changes its file (`vitest -u`) and the apps' tests follow it.
 */

const at = (iso: string) => Date.parse(iso);

/** The stub's "today", noon UTC, and its edges */
const NOW = at('2026-11-12T12:00:00Z');
const JUST_AFTER_MIDNIGHT = at('2026-11-12T00:01:00Z');
const JUST_BEFORE_MIDNIGHT = at('2026-11-12T23:59:00Z');
const NEW_YEAR = at('2027-01-02T09:00:00Z');

async function expectRule(
  rule: string,
  description: string,
  cases: ReadonlyArray<Readonly<Record<string, unknown>>>,
  folder = 'relative-date',
): Promise<void> {
  const file = { cases, description, rule };
  await expect(`${JSON.stringify(file, null, 2)}\n`).toMatchFileSnapshot(
    path.join(CONTRACT_DIR, 'rules', folder, `${rule}.json`),
  );
}

describe('contract/rules/relative-date', () => {
  it('formatWhen: a past day in UTC days, capitalised or in running text', async () => {
    const table: ReadonlyArray<readonly [number, number, boolean]> = [
      [at('2026-11-12T08:00:00Z'), NOW, true],
      [at('2026-11-12T08:00:00Z'), NOW, false],
      [at('2026-11-11T23:30:00Z'), JUST_AFTER_MIDNIGHT, true],
      [at('2026-11-11T23:30:00Z'), JUST_AFTER_MIDNIGHT, false],
      [at('2026-11-12T00:00:00Z'), JUST_BEFORE_MIDNIGHT, true],
      [at('2026-11-10T20:00:00Z'), NOW, true],
      [at('2026-11-06T20:00:00Z'), NOW, true],
      [at('2026-11-05T20:00:00Z'), NOW, true],
      [at('2026-01-08T20:00:00Z'), NOW, true],
      [at('2025-01-08T20:00:00Z'), NOW, true],
      [at('2026-12-30T20:00:00Z'), NEW_YEAR, false],
      [at('2026-12-31T20:00:00Z'), NEW_YEAR, false],
      [at('2024-02-29T12:00:00Z'), NOW, true],
      [at('2026-11-20T12:00:00Z'), NOW, true],
    ];
    await expectRule(
      'formatWhen',
      '"Today", "Yesterday" (lower case with capital false), the weekday within the last week, "Jan 8" this year, "Jan 8, 2025" before; days are UTC days. at and now are epoch ms.',
      table.map(([when, now, capital]) => ({
        at: when,
        capital,
        expected: formatWhen(when, now, { capital }),
        now,
      })),
    );
  });

  it('formatCountdown: an upcoming episode’s air day against today', async () => {
    const table: ReadonlyArray<readonly [string, number | null]> = [
      ['2026-11-12', NOW],
      ['2026-11-13', NOW],
      ['2026-11-13', JUST_BEFORE_MIDNIGHT],
      ['2026-11-15', NOW],
      ['2026-12-24', NOW],
      ['2026-11-10', NOW],
      ['2027-01-04', NEW_YEAR],
      ['', NOW],
      ['2026-02-30', NOW],
    ];
    await expectRule(
      'formatCountdown',
      'The upcoming tile\'s pink line: "Fri · in 3 days", "Fri · tomorrow", "Fri · today" (a past day is today), "Date to be announced" without a valid day. airDate is YYYY-MM-DD; now is epoch ms; days are UTC days.',
      table.map(([airDate, now]) => ({
        airDate,
        expected: formatCountdown(airDate, { now }),
        now,
      })),
    );
  });

  it('countdownOf: days to go as a ticket counts them', async () => {
    const days = [-3, 0, 1, 2, 13, 14, 20, 90, 91, 200, 365];
    await expectRule(
      'countdownOf',
      'Days to go as a count and unit: today (0 or less), days under two weeks, weeks under 13 weeks, then months (30.44 days, rounded).',
      days.map((daysToGo) => ({ daysToGo, expected: countdownOf(daysToGo) })),
    );
  });

  it('memberSince: when an account joined in UTC days', async () => {
    const table: ReadonlyArray<readonly [string, number]> = [
      ['2026-11-12T08:00:00.000Z', NOW],
      ['2026-11-12T00:05:00.000Z', JUST_AFTER_MIDNIGHT],
      ['2026-11-11T23:50:00.000Z', JUST_AFTER_MIDNIGHT],
      ['2024-11-03T10:00:00.000Z', NOW],
      ['2025-02-01T00:00:00.000Z', NOW],
      ['not-a-date', NOW],
    ];
    await expectRule(
      'memberSince',
      '"today" on the UTC day of joining, else "Nov 2024"; null for an unreadable date. createdAt is ISO string; now is epoch ms.',
      table.map(([createdAt, now]) => ({
        createdAt,
        expected: memberSince(createdAt, now),
        now,
      })),
    );
  });
});

/**
 * `contract/rules/first-sign-in/`: when the app shows the one-time welcome
 * (`WelcomeToast`): the sign-in made the account, as the web's callback
 * decides it from `/me`'s `createdAt` and when the sign-in started
 */
describe('contract/rules/first-sign-in', () => {
  it('isFirstSignIn: the account was made after the sign-in started, a minute of clock skew allowed', async () => {
    const STARTED = at('2026-11-12T12:00:00Z');
    const table: ReadonlyArray<readonly [string, number | null]> = [
      ['2026-11-12T12:00:20.000Z', STARTED],
      ['2026-11-12T11:59:30.000Z', STARTED],
      ['2026-11-12T11:59:00.000Z', STARTED],
      ['2026-11-12T11:58:59.000Z', STARTED],
      ['2024-11-03T10:00:00.000Z', STARTED],
      ['2026-11-12T12:00:20.000Z', null],
      ['not-a-date', STARTED],
    ];
    await expectRule(
      'isFirstSignIn',
      'Whether this sign-in made the account: createdAt (ISO string, `/me`) no earlier than a minute before startedAt (epoch ms, when the app started the sign-in); false without a start or for an unreadable date.',
      table.map(([createdAt, startedAt]) => ({
        createdAt,
        expected: isFirstSignIn(createdAt, startedAt),
        startedAt,
      })),
      'first-sign-in',
    );
  });
});

/**
 * `contract/rules/connected-apps/`: a first sync's "How far back", in the
 * viewer's own zone (`zone`, an IANA name, is an argument: the web's browser
 * and the app's device each pass theirs). Days start at the zone's midnight;
 * every instant is epoch ms.
 */
describe('contract/rules/connected-apps', () => {
  /** A Sunday evening in late October: another weekday already in UTC+14 */
  const EVENING = at('2026-10-25T23:30:00Z');
  const LAST_SYNC = at('2026-10-02T21:30:00Z');
  const ZONES = [
    'UTC',
    'Europe/London',
    'America/New_York',
    'Asia/Kolkata',
    'Pacific/Kiritimati',
  ] as const;

  it('formatMoment: a moment with its clock, in the viewer’s zone', async () => {
    // The day the clocks go back in London (01:00 UTC), and one either side
    const now = at('2026-10-25T12:00:00Z');
    const table: ReadonlyArray<readonly [number, number, MomentStyle, string]> =
      [
        [at('2026-10-25T08:05:00Z'), now, 'at', 'Europe/London'],
        // Still British Summer Time, so today there
        [at('2026-10-25T00:30:00Z'), now, 'at', 'Europe/London'],
        [at('2026-10-24T23:30:00Z'), now, 'at', 'Europe/London'],
        [at('2026-10-24T23:30:00Z'), now, 'at', 'America/New_York'],
        [at('2026-10-24T10:00:00Z'), now, 'at', 'Europe/London'],
        [at('2026-10-21T10:00:00Z'), now, 'at', 'Europe/London'],
        [at('2026-10-21T10:00:00Z'), now, 'time-first', 'Europe/London'],
        [at('2026-10-21T10:00:00Z'), now, 'day-first', 'Asia/Kolkata'],
        [at('2026-10-21T10:00:00Z'), now, 'day', 'Asia/Kolkata'],
        [at('2026-09-06T21:05:00Z'), now, 'at', 'Europe/London'],
        [at('2026-09-06T21:05:00Z'), now, 'at', 'Asia/Kolkata'],
        [at('2025-01-08T20:00:00Z'), now, 'at', 'UTC'],
        [
          at('2026-10-26T11:00:00Z'),
          at('2026-10-26T23:59:30Z'),
          'at',
          'Pacific/Kiritimati',
        ],
      ];
    await expectRule(
      'formatMoment',
      '"today at 21:14", "yesterday at 22:40", "Wed at 21:05", "Nov 8 at 21:05", "Jan 8, 2025 at 21:05" (style "at": a status line); "day" is the day alone. The day is the viewer\'s (zone, IANA), the clock 24-hour. at and now are epoch ms.',
      table.map(([at, now, style, zone]) => ({
        at,
        expected: formatMoment(at, now, style, zone),
        now,
        style,
        zone,
      })),
    );
  });

  it('defaultSince: a first sync starts three months back, or where the last one reached', async () => {
    const table: ReadonlyArray<readonly [number, number | null, string]> = [
      ...ZONES.map((zone) => [EVENING, null, zone] as const),
      ...ZONES.map((zone) => [EVENING, LAST_SYNC, zone] as const),
      // The 31st: a day the shorter month doesn't have
      [at('2026-05-31T12:00:00Z'), null, 'UTC'],
      [at('2024-05-31T12:00:00Z'), null, 'UTC'],
      [at('2026-01-15T12:00:00Z'), null, 'UTC'],
      // The clocks skipped midnight in Santiago: the day starts at one
      [
        at('2026-09-06T15:00:00Z'),
        at('2026-09-06T15:00:00Z'),
        'America/Santiago',
      ],
    ];
    await expectRule(
      'defaultSince',
      "Where a first sync reads from: the start of the day three months back (a day the month lacks is its last), or of the day the last connection's sync reached (resumeFrom, null for a first link). definitions are How far back as the server hands it over (sinceScope); now and resumeFrom are epoch ms; zone is the viewer's (IANA); the answer is epoch ms.",
      table.map(([now, resumeFrom, zone]) => ({
        definitions: sinceScope(resumeFrom),
        expected: defaultSince(now, resumeFrom, zone),
        now,
        resumeFrom,
        zone,
      })),
      'connected-apps',
    );
  });

  it('sinceChoices: the picker’s quick days', async () => {
    const table: ReadonlyArray<readonly [number, number | null, string]> = [
      ...ZONES.map((zone) => [EVENING, null, zone] as const),
      [EVENING, LAST_SYNC, 'Europe/London'],
      [EVENING, LAST_SYNC, 'Pacific/Kiritimati'],
      [at('2026-01-02T00:30:00Z'), null, 'Pacific/Kiritimati'],
      [at('2026-01-02T00:30:00Z'), null, 'America/New_York'],
    ];
    await expectRule(
      'sinceChoices',
      'A first sync\'s quick days: a week, a month and three months back, and the year\'s start; after linking again the last sync\'s day leads instead of the week (key "last", "Last sync"). now and resumeFrom are epoch ms; zone is the viewer\'s (IANA); each day is epoch ms.',
      table.map(([now, resumeFrom, zone]) => ({
        definitions: sinceScope(resumeFrom),
        expected: sinceChoices(
          now,
          resumeFrom,
          zone,
        ) satisfies readonly SinceChoice[],
        now,
        resumeFrom,
        zone,
      })),
      'connected-apps',
    );
  });

  it('formatSinceButton: the day button, short', async () => {
    const table: ReadonlyArray<readonly [number, number, string]> = [
      [at('2026-07-19T12:00:00Z'), at('2026-11-19T15:00:00Z'), 'UTC'],
      [at('2025-11-19T12:00:00Z'), at('2026-11-19T15:00:00Z'), 'UTC'],
      // New Year in Kolkata already, not yet in New York
      [at('2025-12-31T19:00:00Z'), at('2026-01-01T02:00:00Z'), 'Asia/Kolkata'],
      [
        at('2026-01-01T00:00:00Z'),
        at('2026-01-01T02:00:00Z'),
        'America/New_York',
      ],
      [
        at('2026-09-06T05:00:00Z'),
        at('2026-09-06T15:00:00Z'),
        'America/Santiago',
      ],
    ];
    await expectRule(
      'formatSinceButton',
      'The day button\'s words: "Aug 19", with the year only when the day isn\'t in now\'s ("Nov 19, 2025"), by the viewer\'s zone (IANA). day and now are epoch ms.',
      table.map(([day, now, zone]) => ({
        day,
        expected: formatSinceButton(day, now, zone),
        now,
        zone,
      })),
      'connected-apps',
    );
  });

  it('formatSinceChoice: a quick day under its name', async () => {
    const table: ReadonlyArray<readonly [number, string]> = [
      [at('2026-07-19T12:00:00Z'), 'UTC'],
      [at('2026-01-01T10:00:00Z'), 'Pacific/Kiritimati'],
      [at('2025-12-31T19:00:00Z'), 'Asia/Kolkata'],
      [at('2026-09-06T05:00:00Z'), 'America/Santiago'],
    ];
    await expectRule(
      'formatSinceChoice',
      'A quick day of the How far back picker under its name: "Jul 19, 2026", by the viewer\'s zone (IANA). day is epoch ms.',
      table.map(([day, zone]) => ({
        day,
        expected: formatSinceChoice(day, zone),
        zone,
      })),
      'connected-apps',
    );
  });

  it('sinceLine: what How far back reads', async () => {
    const everything =
      'Apple keeps only your recent plays in one list, so older ones are read series by series.';
    const table: ReadonlyArray<
      readonly [
        SyncScopeChoice,
        number | null,
        number | null,
        string | undefined,
        string,
      ]
    > = [
      [
        { kind: 'since', since: at('2026-07-19T12:00:00Z') },
        null,
        2542,
        undefined,
        'UTC',
      ],
      [
        { kind: 'since', since: at('2026-07-19T12:00:00Z') },
        null,
        null,
        everything,
        'UTC',
      ],
      [
        { kind: 'since', since: at('2026-07-25T04:00:00Z') },
        at('2026-07-25T04:00:00Z'),
        900,
        undefined,
        'America/New_York',
      ],
      // The same clock time, another zone's day: not the last sync's day
      [
        { kind: 'since', since: at('2026-07-25T04:00:00Z') },
        at('2026-07-25T04:00:00Z'),
        900,
        undefined,
        'UTC',
      ],
      [{ kind: 'everything' }, null, 2542, undefined, 'UTC'],
      [{ kind: 'everything' }, null, null, undefined, 'UTC'],
      [{ kind: 'everything' }, null, null, everything, 'UTC'],
      [{ kind: 'everything' }, LAST_SYNC, 1200, undefined, 'Europe/London'],
    ];
    await expectRule(
      'sinceLine',
      'The How far back row\'s line: "From August 19, 2026 to today.", or that it carries on from the last sync (resumeFrom\'s day, by the viewer\'s zone); for Everything the service\'s own words (everything) when its history isn\'t one list, else "All 2,542 episodes in its history, in one go." or "Your whole history, in one go." scope.since, resumeFrom are epoch ms; total is the history\'s length or null.',
      table.map(([scope, resumeFrom, total, everything, zone]) => ({
        definitions: sinceScope(resumeFrom),
        everything: everything ?? null,
        expected: sinceLine(scope, resumeFrom, total, everything, zone),
        resumeFrom,
        scope,
        total,
        zone,
      })),
      'connected-apps',
    );
  });
});
