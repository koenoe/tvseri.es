import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { isFirstSignIn } from '@/auth/firstSignIn';
import { countdownOf } from '@/lib/format/countdown';
import { formatWhen } from '@/lib/format/when';
import { memberSince } from '@/lib/profile/memberSince';
import { formatCountdown } from '@/lib/series/episodes/format';

import { CONTRACT_DIR } from './_lib/testing/contract';

/**
 * `contract/rules/relative-date/`: the one port in the native apps. Words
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
