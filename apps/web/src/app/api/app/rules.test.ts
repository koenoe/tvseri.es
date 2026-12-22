import path from 'node:path';
import type { ConnectionUnresolved } from '@tvseri.es/schemas';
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
import { countdownOf } from '@/lib/format/countdown';
import { zonedDayKey } from '@/lib/format/date';
import { formatWhen } from '@/lib/format/when';
import { syncedNight } from '@/lib/home/syncNoteWords';
import { memberSince } from '@/lib/profile/memberSince';
import { premiereLine } from '@/lib/profile/runway';
import { formatCountdown } from '@/lib/series/episodes/format';
import { welcomeStanding, welcomeTileWords } from '@/lib/welcome/standing';

import { reviewGroupsAnswer } from './_lib/settings/connectionReview';
import { CONTRACT_DIR } from './_lib/testing/contract';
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
