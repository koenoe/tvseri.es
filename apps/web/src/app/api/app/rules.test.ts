import path from 'node:path';
import { BINGE_WALL_KEYS, type ConnectionUnresolved } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { isFirstSignIn } from '@/auth/firstSignIn';
import {
  lastWatchedLabel,
  lastWatchedService,
  recentSyncLabel,
  syncedWhen,
} from '@/components/up-next/upNextCopy';
import { formatMoment, type MomentStyle } from '@/lib/connections/relativeTime';
import {
  withClosed,
  withNewEntries,
  withReasked,
} from '@/lib/connections/review/serviceReview';
import { barHeight, dayName, weekOf } from '@/lib/connections/scrobbleWeek';
import { formatMonthDay } from '@/lib/format/calendarDay';
import { countdownOf } from '@/lib/format/countdown';
import { zonedDayKey } from '@/lib/format/date';
import { formatWhen } from '@/lib/format/when';
import { layoutWall, type WallBox } from '@/lib/home/bingeWall/layout';
import { nightsPlan, paceOf } from '@/lib/home/bingeWall/nights';
import {
  wallHeading,
  wallName,
  wallShortName,
} from '@/lib/home/bingeWall/words';
import { syncedNight } from '@/lib/home/syncNoteWords';
import { toMarkWhen, type WhenChoice } from '@/lib/marking/when';
import {
  OWNER_LANES,
  ownerLanesOf,
  placeOwnerLanes,
  placeVisitorLanes,
  stackOf,
  VISITOR_LANES,
  visitorLanesOf,
} from '@/lib/profile/lanePlacement';
import { memberSince } from '@/lib/profile/memberSince';
import { premiereLine } from '@/lib/profile/runway';
import { formatCountdown } from '@/lib/series/episodes/format';
import { CODES, COLS, GRID, HEIGHT, ROWS, WIDTH } from '@/lib/stats/worldDots';
import { welcomeStanding, welcomeTileWords } from '@/lib/welcome/standing';

import { reviewGroupsAnswer } from './_lib/settings/connectionReview';
import { CONTRACT_DIR } from './_lib/testing/contract';
import { opensTheApp } from './_lib/testing/opensTheApp';
import {
  ambiguous,
  episodeNotFound,
  REVIEW_PAGE,
  seriesNotFound,
} from './_lib/testing/reviewEntries';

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

  it('formatMonthDay: the day a snooze ends, a UTC day', async () => {
    const table = [
      at('2027-03-04T12:00:00Z'),
      // Mar 5 already in Amsterdam
      at('2027-03-04T23:30:00Z'),
      // still Mar 3 in New York
      at('2027-03-04T00:30:00Z'),
      at('2027-01-01T00:00:00Z'),
    ];
    await expectRule(
      'formatMonthDay',
      '"Mar 4", with no year: the Snooze key\'s "Back Mar 4". The day is a UTC day, whatever the device\'s zone. at is epoch ms.',
      table.map((when) => ({ at: when, expected: formatMonthDay(when) })),
    );
  });

  it('formatMoment: a moment with its clock in each style the answers name, in the viewer’s zone', async () => {
    // The day the clocks go back in London (01:00 UTC), and around it
    const now = at('2026-10-25T12:00:00Z');
    const table: ReadonlyArray<readonly [number, number, string]> = [
      [at('2026-10-25T08:05:00Z'), now, 'Europe/London'],
      // Still British Summer Time, so today there
      [at('2026-10-25T00:30:00Z'), now, 'Europe/London'],
      [at('2026-10-24T23:30:00Z'), now, 'Europe/London'],
      [at('2026-10-24T23:30:00Z'), now, 'America/New_York'],
      [at('2026-10-24T10:00:00Z'), now, 'Europe/London'],
      [at('2026-10-21T10:00:00Z'), now, 'Europe/London'],
      [at('2026-09-06T21:05:00Z'), now, 'Europe/London'],
      [at('2026-09-06T21:05:00Z'), now, 'Asia/Kolkata'],
      [at('2025-01-08T20:00:00Z'), now, 'UTC'],
      [
        at('2026-10-26T11:00:00Z'),
        at('2026-10-26T23:59:30Z'),
        'Pacific/Kiritimati',
      ],
    ];
    const styles: ReadonlyArray<MomentStyle> = [
      'at',
      'day',
      'day-first',
      'time-first',
    ];
    await expectRule(
      'formatMoment',
      'A moment in the style its answer names (AppMoment.style, after its prefix): at "today at 21:14", "yesterday at 22:40", "Wed at 21:05", "Nov 8 at 21:05", "Jan 8, 2025 at 21:05" (a status line: Last sync, Watched); day the day alone, "today", "Oct 2" (a date line: Not this show); day-first "Today, 21:14", "Yesterday, 22:40", "Nov 8, 21:05" (lists: the live marks, the spotlight); time-first "21:14 today", "21:05 Wed" (nav lines: Plex receiving). The day is the viewer\'s (zone, IANA), the clock 24-hour. at and now are epoch ms.',
      styles.flatMap((style) =>
        table.map(([when, now, zone]) => ({
          at: when,
          expected: formatMoment(when, now, style, zone),
          now,
          style,
          zone,
        })),
      ),
    );
  });

  it('formatMoment on-day: a day on either side of now, as Notifications’ rows say it', async () => {
    const now = at('2026-12-25T21:00:00Z');
    const table: ReadonlyArray<readonly [number, number, string]> = [
      [at('2026-12-25T09:00:00Z'), now, 'Europe/London'],
      [at('2026-12-26T18:00:00Z'), now, 'Europe/London'],
      [at('2026-12-24T18:00:00Z'), now, 'Europe/London'],
      [at('2026-12-31T18:00:00Z'), now, 'Europe/London'],
      [at('2027-01-01T18:00:00Z'), now, 'Europe/London'],
      [at('2026-12-19T18:00:00Z'), now, 'Europe/London'],
      [at('2026-12-18T18:00:00Z'), now, 'Europe/London'],
      [at('2025-12-29T18:00:00Z'), now, 'Europe/London'],
      // Tomorrow already there
      [at('2026-12-26T08:00:00Z'), now, 'Pacific/Auckland'],
      // The clocks go back that night
      [at('2026-10-26T18:00:00Z'), at('2026-10-24T22:30:00Z'), 'Europe/London'],
    ];
    await expectRule(
      'onDay',
      'A day on either side of now in running text (AppMoment.style on-day, after its prefix: "Reacher tomorrow"): "today", "tomorrow", "yesterday", "on Monday" within six days either way, else "on October 27", and "on December 29, 2025" for a day of an earlier year (never for one to come). The day is the viewer\'s (zone, IANA). at and now are epoch ms.',
      table.map(([when, now, zone]) => ({
        at: when,
        expected: formatMoment(when, now, 'on-day', zone),
        now,
        zone,
      })),
    );
  });

  it('syncedWhen: when a synced watch came in, as an In progress row says it', async () => {
    const table: ReadonlyArray<readonly [number, number]> = [
      [at('2026-11-12T08:00:00Z'), NOW],
      [at('2026-11-11T22:40:00Z'), NOW],
      [at('2026-11-11T23:30:00Z'), JUST_AFTER_MIDNIGHT],
      [at('2026-11-10T20:00:00Z'), NOW],
      [at('2026-11-06T20:00:00Z'), NOW],
      [at('2026-10-26T20:00:00Z'), NOW],
    ];
    await expectRule(
      'syncedWhen',
      'The day of a synced watch beside its service ("Netflix, last night"): formatWhen in running text (capital false), with "yesterday" said "last night". Days are UTC days. at and now are epoch ms.',
      table.map(([when, now]) => ({
        at: when,
        expected: syncedWhen(when, now),
        now,
      })),
    );
  });

  it('lastWatched: a Continue watching card’s pill and row, from the watch’s parts', async () => {
    const table = [
      [at('2026-11-11T22:40:00Z'), 'bbc-sync', NOW],
      [at('2026-11-11T22:40:00Z'), 'here', NOW],
      [at('2026-11-12T08:00:00Z'), 'netflix-sync', NOW],
      [at('2026-11-09T20:00:00Z'), 'prime-sync', NOW],
      // the row says nothing of a sync a week old; the pill still names it
      [NOW - 7 * 86_400_000 + 1, 'netflix-sync', NOW],
      [NOW - 7 * 86_400_000, 'netflix-sync', NOW],
      [at('2025-07-05T20:00:00Z'), 'netflix-sync', NOW],
      [at('2025-07-05T20:00:00Z'), undefined, NOW],
      [null, undefined, NOW],
    ] as const;
    await expectRule(
      'lastWatched',
      'The last watched episode on Continue watching. pill, the Up next card\'s: "{code} · {service}, {syncedWhen}" for a watch a sync brought, else "Last watched {code} {formatWhen, lower case}". row, an In progress row\'s: "{service}, {syncedWhen}" for a synced watch less than seven days old. Null: nothing drawn. at and now are epoch ms.',
      table.map(([when, source, now]) => {
        const item = {
          lastWatchedAt: when,
          lastWatchedCode: when === null ? null : 'S02E03',
          lastWatchedSource: source,
        };
        return {
          at: when,
          code: item.lastWatchedCode,
          now,
          pill: lastWatchedLabel(item, now),
          row: recentSyncLabel(item, now),
          service: lastWatchedService(item),
        };
      }),
    );
  });

  it('syncedNight: when the sync note’s episodes came in', async () => {
    const table: ReadonlyArray<readonly [number, number]> = [
      [at('2026-11-12T05:12:00Z'), NOW],
      [at('2026-11-11T22:40:00Z'), NOW],
      [NOW - 86_400_000, NOW],
      [NOW - 86_400_000 - 1, NOW],
      [at('2026-11-10T05:12:00Z'), NOW],
      [at('2026-11-01T05:12:00Z'), NOW],
    ];
    await expectRule(
      'syncedNight',
      'The sync note\'s "Last night": for the 24 hours after the sync, then formatWhen (an answer kept that long). at and now are epoch ms.',
      table.map(([when, now]) => ({
        at: when,
        expected: syncedNight(when, now),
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

  it('premiereLine: how far off a caught-up series’ premiere is', async () => {
    await expectRule(
      'premiereLine',
      "A Catching up row's premiere, from the whole UTC days to its date.",
      [0, 1, 6, 30].map((daysToGo) => ({
        daysToGo,
        expected: premiereLine(daysToGo),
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
 * `contract/rules/first-sign-in/`: when the app opens the welcome after a
 * sign-in: the sign-in made the account, as the web's callback decides it
 * from `/me`'s `createdAt` and when the sign-in started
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
 * `contract/rules/app-links/`: the links iOS hands the app, by the file the
 * website serves Apple. The app must have a page for every one of them
 */
describe('contract/rules/app-links', () => {
  it('opensTheApp: a series, a person and a member’s pages; the rest stays in the browser', async () => {
    const table: ReadonlyArray<readonly [string, boolean]> = [
      ['/287238/furious', true],
      ['/287238', true],
      ['/136315/the-bear?season=2&episode=6', true],
      ['/person/17419/bryan-cranston', true],
      ['/person/17419', true],
      ['/u/juno', true],
      ['/u/juno/calendar', true],
      ['/u/juno/circle', true],
      ['/u/juno/history', true],
      ['/u/juno/library', true],
      ['/u/juno/library/up-to-date', true],
      ['/u/juno/stats/2026', true],
      ['/', false],
      ['/discover', false],
      ['/genre/crime', false],
      ['/person', false],
      ['/u/', false],
      ['/settings/connected-apps', false],
      ['/welcome', false],
      ['/privacy', false],
      ['/extension', false],
      // The sign-in, on the web and in the app
      ['/sign-in/ios?code=1&state=2', false],
      ['/sign-in/error', false],
      ['/api/auth/callback?code=1&state=2', false],
      // Where a sign-in on the web returns to
      ['/287238/furious#web', false],
      // A year's pictures
      ['/u/juno/stats/2026/card?format=story', false],
      ['/u/juno/stats/2026/opengraph-image', false],
    ];
    for (const [link, expected] of table) {
      expect.soft(opensTheApp(link), link).toBe(expected);
    }
    await expectRule(
      'opensTheApp',
      'Whether iOS hands a link on www.tvseri.es (or tvseri.es) to the app, by the association file.',
      table.map(([link]) => ({ expected: opensTheApp(link), link })),
      'app-links',
    );
  });
});

/**
 * `contract/rules/welcome-standing/`: how a picked series shows on the
 * welcome's Watching and Watched grids, the ✓ and the button's count from
 * one rule (the server's setup parts follow it too), and the words it shows,
 * so the app and the web never disagree on any of them
 */
describe('contract/rules/welcome-standing', () => {
  const kinds = [
    null,
    'watching',
    'watchlist',
    'up-to-date',
    'finished',
    'stopped',
  ] as const;
  const steps = ['watching', 'watched'] as const;
  const stateOf = (kind: (typeof kinds)[number]) =>
    kind ? { kind, label: kind } : null;

  it('welcomeStanding: ticked on one step, held on the other', async () => {
    const cases = steps.flatMap((step) =>
      kinds.map((kind) => ({
        expected: welcomeStanding(step, stateOf(kind)),
        kind,
        step,
      })),
    );
    await expectRule(
      'welcomeStanding',
      'A series on a welcome grid step: "ticked" (the ✓, counted on the step’s button), "held" (it counts on the other step: its words, no ✓, not counted) or "unpicked" (kind null). Each series counts once, by its shelf, wherever it was picked: watching or the watchlist on Watching; up to date, finished or stopped (a partial watch picked on Watched is history) on Watched.',
      cases,
      'welcome-standing',
    );
  });

  it('welcomeTileWords: the words a picked tile shows', async () => {
    const cases = steps.flatMap((step) =>
      kinds.map((kind) => ({
        expected: welcomeTileWords(step, stateOf(kind)),
        kind,
        step,
      })),
    );
    await expectRule(
      'welcomeTileWords',
      'The words a picked tile shows (null unpicked), each a template in the welcome answer filled with the state’s label: "label" its own label where it counts; "onWatched" (watching.onWatched) on Watching for a series that counts on Watched; "onWatching" (watched.onWatching) on Watched for a series that counts on Watching, which Watched’s suggestions leave out.',
      cases,
      'welcome-standing',
    );
  });
});

describe('contract/rules/week-bars', () => {
  const marksAt = (...isos: ReadonlyArray<string>) =>
    isos.map((iso) => ({ watchedAt: at(iso) }));
  /** Its height as each layout draws it: the web's tallest bars */
  const TALLEST = { desktop: 56, phone: 40 } as const;

  it('weekOf: the seven days ending today on the viewer’s calendar, with each day’s marks', async () => {
    const table: ReadonlyArray<
      readonly [ReadonlyArray<{ watchedAt: number }>, string, string]
    > = [
      // nothing this week
      [[], '2026-11-15', 'UTC'],
      // 23:30 UTC on Fri 13 Nov: Sat in Tokyo, Fri in New York
      [marksAt('2026-11-13T23:30:00Z'), '2026-11-15', 'Asia/Tokyo'],
      [marksAt('2026-11-13T23:30:00Z'), '2026-11-15', 'America/New_York'],
      // a busy day beside a quiet one, and a mark from before the week
      [
        marksAt(
          '2026-11-15T20:00:00Z',
          '2026-11-15T21:00:00Z',
          '2026-11-15T22:00:00Z',
          '2026-11-12T20:00:00Z',
          '2026-11-08T20:00:00Z',
        ),
        '2026-11-15',
        'Europe/London',
      ],
      // the clocks go back in London on Sun 25 Oct: still seven days
      [
        marksAt('2026-10-25T00:30:00Z', '2026-10-25T23:30:00Z'),
        '2026-10-27',
        'Europe/London',
      ],
      // across the year's end
      [marksAt('2026-12-31T23:00:00Z'), '2027-01-02', 'Europe/Amsterdam'],
    ];
    await expectRule(
      'weekOf',
      "The live card's week: the seven calendar days ending on today, oldest first, stepping by calendar date (a week with a clock change still has seven days). today is the phone's own local calendar day (YYYY-MM-DD), not the UTC day the relative-date rules use; each mark (watchedAt, epoch ms) counts on its day in zone (IANA). key is YYYY-MM-DD, label \"Fri Nov 13\" (a pressed day's list: \"{day}\" in the answer's marks label), letter the weekday's first letter.",
      table.map(([marks, today, zone]) => ({
        expected: weekOf(marks, today, (at) => zonedDayKey(at, zone)),
        marks: marks.map(({ watchedAt }) => watchedAt),
        today,
        zone,
      })),
      'week-bars',
    );
  });

  it('barHeight: a day’s bar against the busiest day', async () => {
    const table: ReadonlyArray<readonly [number, number]> = [
      [0, 0],
      [0, 5],
      [1, 1],
      [1, 5],
      [1, 40],
      [3, 5],
      [5, 5],
      [12, 40],
    ];
    await expectRule(
      'barHeight',
      "A bar's height in points: count scaled to the busiest day's (tallest), rounded, never under 8 for a day with marks; a day without marks is a 3-point stub. The web draws tallest 56 on desktop and 40 on a phone.",
      Object.values(TALLEST).flatMap((tallest) =>
        table.map(([count, busiest]) => ({
          busiest,
          count,
          expected: barHeight(count, busiest, tallest),
          tallest,
        })),
      ),
      'week-bars',
    );
  });

  it('dayName: a bar’s name for assistive tech', async () => {
    const days = weekOf(
      marksAt(
        '2026-11-13T20:00:00Z',
        '2026-11-14T20:00:00Z',
        '2026-11-14T21:00:00Z',
      ),
      '2026-11-15',
      (at) => zonedDayKey(at, 'UTC'),
    );
    await expectRule(
      'dayName',
      '"Fri Nov 13: 1 episode", "Sat Nov 14: 2 episodes", "Sun Nov 15: no episodes": the day\'s label (weekOf) and its count.',
      days.slice(-3).map((day) => ({
        count: day.count,
        expected: dayName(day),
        label: day.label,
      })),
      'week-bars',
    );
  });
});

describe('contract/rules/review-merge', () => {
  type Entries = ReadonlyArray<ConnectionUnresolved>;
  /** What comes in: Show more's page, or a fix's or Skip's answer */
  type Incoming = Readonly<
    | { kind: 'page'; items: Entries }
    | { kind: 'write'; closed: ReadonlyArray<string>; open?: Entries }
  >;

  /** Another title's entries, for the cases that need two */
  const named = (
    entry: ConnectionUnresolved,
    title: string,
  ): ConnectionUnresolved => ({ ...entry, row: { ...entry.row, title } });

  /**
   * The web card's own fold (`useServiceReview`): a page's new entries go
   * after the held ones, a write closes its keys and puts the re-asked
   * entries in place; the card then regroups what's left
   */
  const fold = (held: Entries, incoming: Incoming) => {
    if (incoming.kind === 'page') {
      return reviewGroupsAnswer(withNewEntries(held, incoming.items));
    }
    return reviewGroupsAnswer(
      withReasked(held, incoming.open ?? []),
      withClosed(new Set(), incoming.closed),
    );
  };

  /** A list as the app holds it: its groups, and its entries' order */
  const listOf = (entries: Entries) => ({
    groups: reviewGroupsAnswer(entries),
    order: entries.map(({ key }) => key),
  });

  /** The incoming answer as the app gets it: a page's groups and order, or a write's `closed` and `open` */
  const answered = (incoming: Incoming) =>
    incoming.kind === 'page'
      ? { ...listOf(incoming.items), kind: 'page' }
      : {
          closed: incoming.closed,
          kind: 'write',
          open: reviewGroupsAnswer(incoming.open ?? []),
        };

  const reasked = (key: string): ConnectionUnresolved => ({
    ...episodeNotFound(key),
    episodes: [
      { episodeNumber: 1, seasonNumber: 1, title: 'One' },
      { episodeNumber: 2, seasonNumber: 1, title: 'Two' },
    ],
    row: { episode: 'Episode 9', season: 'Season 1', title: 'Top Boy' },
    series: {
      id: 7,
      network: 'Netflix',
      posterImage: null,
      title: 'Top Boy',
      year: '2019',
    },
  });

  it('merges a page or a write into the held list as the web’s card regroups it', async () => {
    const table: ReadonlyArray<readonly [string, Entries, Incoming]> = [
      [
        'a closed key leaves; an item with no entries left leaves',
        REVIEW_PAGE,
        { closed: ['8101', '8104'], kind: 'write' },
      ],
      [
        'a re-asked entry leaves its item for its incoming one, in its own place in the list',
        [
          named(seriesNotFound('8100', 'Chapter 1'), 'Alpha'),
          ambiguous('8101', 'One'),
          ambiguous('8103', 'Episode 9'),
          named(seriesNotFound('8106', 'Chapter 1'), 'Omega'),
        ],
        { closed: ['8101'], kind: 'write', open: [reasked('8103')] },
      ],
      [
        'a held key asked again keeps its place and takes the new words',
        [
          seriesNotFound('8102', 'Chapter 1'),
          episodeNotFound('8104'),
          named(seriesNotFound('8106', 'Chapter 1'), 'Omega'),
        ],
        { closed: [], kind: 'write', open: [reasked('8104')] },
      ],
      [
        'Which series? stays sorted by most entries first',
        [
          ambiguous('8101', 'One'),
          ambiguous('8103', 'Two'),
          named(ambiguous('8105', 'One'), 'Skins'),
        ],
        {
          items: [
            named(ambiguous('8107', 'Two'), 'Skins'),
            named(ambiguous('8109', 'Three'), 'Skins'),
          ],
          kind: 'page',
        },
      ],
      [
        'a series not found with more than one entry is titled by its query',
        [seriesNotFound('8102', 'Chapter 1')],
        { items: [seriesNotFound('8106', 'Chapter 2')], kind: 'page' },
      ],
      [
        'one entry left of a series not found is titled by its row',
        [
          seriesNotFound('8102', 'Chapter 1'),
          seriesNotFound('8106', 'Chapter 2'),
        ],
        { closed: ['8102'], kind: 'write' },
      ],
      [
        'an item takes the place of its first entry left: closing it moves the item after the ones between',
        [
          seriesNotFound('8102', 'Chapter 1'),
          episodeNotFound('8104'),
          seriesNotFound('8106', 'Chapter 2'),
        ],
        { closed: ['8102'], kind: 'write' },
      ],
      [
        'a page’s entries go after the held ones whatever their keys',
        [named(seriesNotFound('8200', 'Chapter 1'), 'Alpha')],
        { items: [episodeNotFound('8104')], kind: 'page' },
      ],
      [
        'a page adds its new items after the held ones, and ignores keys already held',
        [ambiguous('8101', 'One'), seriesNotFound('8102', 'Chapter 1')],
        {
          items: [
            {
              ...ambiguous('8101', 'One'),
              row: { ...ambiguous('8101', 'One').row, title: 'Changed' },
            },
            episodeNotFound('8104'),
            ambiguous('8103', 'Two'),
          ],
          kind: 'page',
        },
      ],
    ];
    await expectRule(
      'merge',
      "The review list's groups after a later page (kind page: its groups and order) or a fix's or Skip's answer (kind write: closed and open), merged into the list the app holds (held: its groups and its entries' order). expected is the web card's own regrouping (withNewEntries, withClosed, withReasked, then problemGroups); the rules are in AppConnectionReviewSchema's comment, and replaying them from held and incoming alone gives expected.",
      table.map(([name, held, incoming]) => ({
        expected: fold(held, incoming),
        held: listOf(held),
        incoming: answered(incoming),
        name,
      })),
      'review-merge',
    );
  });
});

describe('contract/rules/binge-wall', () => {
  it('names: each wall by when it would be watched', async () => {
    const table: ReadonlyArray<readonly [string, string | null]> = [
      ['2026-12-01', 'GB'],
      ['2026-12-23', 'AU'],
      ['2026-02-28', 'NL'],
      ['2026-03-01', 'US'],
      ['2026-03-01', 'NZ'],
      ['2026-06-15', null],
      ['2026-06-15', 'ZA'],
      ['2026-09-01', 'GB'],
      ['2026-09-01', 'AR'],
      ['2026-11-30', 'BR'],
    ];
    await expectRule(
      'names',
      "A wall's name, its short name (where the four don't fit side by side) and its heading. \"This winter\" goes by whole months from December, the other half of the year for a country south of the equator (southern.json lists them); country is ISO 3166-1, null when unknown (northern). day is the viewer's, YYYY-MM-DD.",
      table.flatMap(([day, country]) =>
        BINGE_WALL_KEYS.map((key) => {
          const when = { country, day };
          return {
            country,
            day,
            expected: {
              heading: wallHeading(key, when),
              name: wallName(key, when),
              short: wallShortName(key, when),
            },
            key,
          };
        }),
      ),
      'binge-wall',
    );
  });

  it('southern: the countries with their seasons the other way round', async () => {
    const codes = Array.from({ length: 26 * 26 }, (_, i) =>
      String.fromCharCode(65 + Math.floor(i / 26), 65 + (i % 26)),
    );
    await expectRule(
      'southern',
      'Every country whose December is summer.',
      codes
        .filter(
          (country) =>
            wallShortName('season', { country, day: '2026-12-01' }) ===
            'Summer',
        )
        .map((country) => ({ country })),
      'binge-wall',
    );
  });

  it("nightsPlan: a picture's first pace, the most its steps reach, and when each pace is done", async () => {
    const table: ReadonlyArray<
      readonly [(typeof BINGE_WALL_KEYS)[number], number, number, string]
    > = [
      ['tonight', 1, 52, '2026-12-23'],
      ['tonight', 3, 156, '2026-12-23'],
      ['tonight', 11, 242, '2026-12-23'],
      ['weekend', 5, 324, '2026-12-23'],
      ['weekend', 8, 474, '2026-12-30'],
      ['weekend', 24, 528, '2026-12-23'],
      ['month', 63, 2847, '2026-12-23'],
      ['month', 42, 2580, '2028-02-27'],
      ['season', 60, 3600, '2026-12-23'],
      ['season', 186, 4260, '2026-12-23'],
    ];
    await expectRule(
      'nightsPlan',
      'start and max: the episodes a night an opened picture starts at and its steps reach (1 to max), by its wall and its episodes. plan: for each perNight, "Done in one night" or "Done in N nights", the day of the last one ("Tonight", else "Fri Dec 25", with ", 2027" outside today\'s year), and what a night takes. minutes is for all the episodes; today is the viewer\'s, YYYY-MM-DD.',
      table.map(([key, episodes, minutes, today]) => {
        const { max, start } = paceOf(key, episodes);
        return {
          episodes,
          key,
          max,
          minutes,
          plans: Array.from({ length: max }, (_, i) => ({
            expected: nightsPlan({
              episodes,
              minutes,
              perNight: i + 1,
              today,
            }),
            perNight: i + 1,
          })),
          start,
          today,
        };
      }),
      'binge-wall',
    );
  });

  it('layout: where each picture and the shorter wall lie', async () => {
    const rounded = ({ height, width, x, y }: WallBox) => ({
      height: Math.round(height * 100) / 100,
      width: Math.round(width * 100) / 100,
      x: Math.round(x * 100) / 100,
      y: Math.round(y * 100) / 100,
    });
    const VALUES = [
      [324, 156, 132],
      [492, 474, 462, 390],
      [2820, 2580, 1980, 1620],
      [4620, 4260, 4200, 3600],
      [240, 240, 240],
      [325, 392, 456, 360],
      [2820, 3000, 1620, 2220],
      [600, 60, 60, 60],
      [70, 4800, 300],
    ];
    const SIZES = [
      { height: 560, width: 1220 },
      { height: 700, width: 660 },
      { height: 520, width: 340 },
      { height: 460, width: 806 },
    ];
    await expectRule(
      'layout',
      "The wall as a treemap in size (points): a picture's area is its share of the minutes, of what the shorter wall's corner (nested, bottom left) leaves. Pictures go longest first. A box is cut in two, across then down, for every split of its pictures (the longest always in the first part, bit i of the split puts picture i + 1 there too), and the first cut whose worst picture is the least far from its art's shape (16:9, or 2:3, which counts 1.15) is kept. For the corner every split is costed in order (bit i puts picture i in its strip), a column then a row, and the first cheapest kept. index is the value drawn; rectangles are rounded to 0.01, so compare within 0.02.",
      VALUES.flatMap((minutes) =>
        SIZES.flatMap((size) =>
          [false, true].map((nested) => {
            const { nest, tiles } = layoutWall(minutes, size, nested);
            return {
              expected: {
                nest: nest && rounded(nest),
                tiles: tiles.map((tile) => ({
                  index: tile.index,
                  ...rounded(tile),
                })),
              },
              minutes,
              nested,
              size,
            };
          }),
        ),
      ),
      'binge-wall',
    );
  });
});

describe('contract/rules/profile-lanes', () => {
  /** Blocks of these heights in page order; a 0 is an empty one */
  const blocksOf = <Name extends string>(
    names: ReadonlyArray<Name>,
    heights: ReadonlyArray<number>,
    emptyHeight: number,
  ) =>
    names.map((name, index) => {
      const height = heights[index] ?? 0;
      return { empty: height === 0, height: height || emptyHeight, name };
    });

  it('owner: which lane each of their six stands in', async () => {
    const table: ReadonlyArray<ReadonlyArray<number>> = [
      [0, 0, 0, 0, 0, 0],
      [352, 494, 600, 274, 310, 626],
      [0, 0, 0, 210, 246, 626],
      [0, 0, 0, 0, 214, 0],
      [288, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 618],
      [288, 0, 369, 0, 271, 0],
      [0, 502, 0, 210, 0, 0],
      [288, 502, 543, 210, 271, 618],
      [288, 502, 0, 0, 0, 618],
      [0, 0, 543, 0, 0, 230],
      [180, 502, 543, 0, 271, 0],
    ];
    // An empty block is a line on the web and a card in the app
    await expectRule(
      'owner',
      "Where the owner's six blocks stand side by side, by how tall each is (points or px) and whether it has something in it; 20 lies between two. The full ones keep the page's order, cut into two lanes, and the empty ones go under them, in order too, where the two lanes end nearest each other. Of equal answers the latest cut wins, then the fewest empty ones in the first lane.",
      table.flatMap((heights) =>
        [102, 194].map((emptyHeight) => {
          const blocks = blocksOf(OWNER_LANES, heights, emptyHeight);
          return {
            blocks,
            expected: ownerLanesOf(placeOwnerLanes(blocks), blocks),
          };
        }),
      ),
      'profile-lanes',
    );
  });

  it('stack: the empty ones under the others', async () => {
    const mixes = Array.from({ length: 2 ** OWNER_LANES.length }, (_, mix) =>
      OWNER_LANES.map((_, index) => ((mix >> index) & 1) * 300),
    );
    await expectRule(
      'stack',
      "The order the owner's six blocks stand in where they stack: what has something in it first, the empty ones under it, both in the page's order.",
      mixes.map((heights) => {
        const blocks = blocksOf(OWNER_LANES, heights, 166);
        return { blocks, expected: stackOf(blocks) };
      }),
      'profile-lanes',
    );
  });

  it('visitor: which of the three has a lane to itself', async () => {
    const table: ReadonlyArray<ReadonlyArray<number>> = [
      [0, 0, 0],
      [510, 285, 298],
      [178, 285, 298],
      [178, 0, 0],
      [0, 454, 0],
      [0, 0, 298],
      [620, 454, 298],
    ];
    await expectRule(
      'visitor',
      "Where a visitor's three blocks stand side by side: one has a lane to itself, whichever makes the two end nearest each other (the earliest of equals). They keep the stack's order (the empty ones last) and its first block opens the first lane.",
      table.flatMap((heights) =>
        [102, 194].map((emptyHeight) => {
          const blocks = blocksOf(VISITOR_LANES, heights, emptyHeight);
          return {
            blocks,
            expected: visitorLanesOf(placeVisitorLanes(blocks)),
          };
        }),
      ),
      'profile-lanes',
    );
  });
});

describe('contract/rules/mark-when', () => {
  it('toMarkWhen: the instant each of the date picker’s answers saves', async () => {
    const picks: ReadonlyArray<Exclude<WhenChoice['kind'], 'day'>> = [
      'now',
      'yesterday',
      'weekend',
      'release',
      'unknown',
    ];
    const table: ReadonlyArray<readonly [string, string]> = [
      ['2026-11-12T08:15:30.250Z', 'Europe/London'],
      ['2026-11-12T22:40:00Z', 'Europe/Amsterdam'],
      // still Wednesday there
      ['2026-11-12T02:40:00Z', 'America/New_York'],
      // Sunday: this weekend isn't over
      ['2026-11-15T12:00:00Z', 'UTC'],
      // the day after the clocks went back, and after they went forward
      ['2026-10-25T20:00:00Z', 'Europe/London'],
      ['2026-03-29T20:00:00Z', 'Europe/London'],
      // the first of a month
      ['2027-01-01T10:00:00Z', 'Asia/Kolkata'],
    ];
    // Noon on the picked day, and one picked today before its evening
    const days: ReadonlyArray<readonly [string, string, string]> = [
      ['2026-11-03T12:00:00Z', '2026-11-12T08:15:00Z', 'Europe/London'],
      ['2026-11-12T07:00:00Z', '2026-11-12T08:15:00Z', 'Europe/London'],
      ['2026-07-04T16:00:00Z', '2026-11-12T08:15:00Z', 'America/New_York'],
    ];
    await expectRule(
      'toMarkWhen',
      "What a pick in the date panel saves: Yesterday the same time a day earlier, Last weekend and a picked day (day, an instant in it) 21:00 that day and never later than now, release the zone's offset (minutes west). now and watchedAt are epoch ms, zone is the viewer's (IANA).",
      [
        ...table.flatMap(([now, zone]) =>
          picks.map((pick) => ({
            day: null,
            expected: toMarkWhen({ kind: pick }, at(now), zone),
            now: at(now),
            pick,
            zone,
          })),
        ),
        ...days.map(([day, now, zone]) => ({
          day: at(day),
          expected: toMarkWhen(
            { day: new Date(at(day)), kind: 'day' },
            at(now),
            zone,
          ),
          now: at(now),
          pick: 'day',
          zone,
        })),
      ],
      'mark-when',
    );
  });
});

describe('contract/rules/world-dots', () => {
  it('the dotted world map: which country each cell is', async () => {
    await expectRule(
      'grid',
      "Stats' world map: cols by rows cells over width by height, one character a cell, row by row. A space is sea, # land of no listed country, any other its country, codes[character - 0xC0].",
      [
        {
          codes: CODES,
          cols: COLS,
          grid: Array.from({ length: ROWS }, (_, row) =>
            GRID.slice(row * COLS, (row + 1) * COLS),
          ),
          height: HEIGHT,
          rows: ROWS,
          width: WIDTH,
        },
      ],
      'world-dots',
    );
  });
});
