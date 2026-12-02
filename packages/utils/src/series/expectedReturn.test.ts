import { describe, expect, it } from 'vitest';

import { byExpectedReturn } from './expectedReturn';
import { returnEstimate } from './returnEstimate';

const NOW = Date.parse('2026-12-02T12:00:00Z');

const show = (
  id: string,
  premieres: ReadonlyArray<string>,
  {
    favourite = false,
    finishedAt,
    network,
  }: Readonly<{
    favourite?: boolean;
    finishedAt?: number;
    network?: Readonly<{ id: number; name: string }>;
  }> = {},
) => ({
  estimate: returnEstimate({ network, premieres }, NOW),
  favourite,
  finishedAt,
  id,
});

const NETFLIX = { id: 213, name: 'Netflix' };

describe('byExpectedReturn', () => {
  it('sorts on the estimate’s centre: due and overdue first (latest first: board 1’s first five), then soonest, then no estimate (latest finished first)', () => {
    const shows = [
      show(
        'ted-lasso',
        ['2020-08-14', '2021-07-23', '2023-03-14', '2026-08-04'],
        {
          finishedAt: 100,
        },
      ),
      show('night-manager', ['2016-02-21', '2026-01-01'], { finishedAt: 200 }),
      // one season on Netflix: Jul 2024 + 22, long overdue
      show('tokyo-swindlers', ['2024-07-25'], { network: NETFLIX }),
      // one season, a network with no usual gap: no estimate
      show('new-streamer', ['2025-04-01'], {
        finishedAt: 300,
        network: { id: 999_999, name: 'New' },
      }),
      // yearly in November: due last month, late
      show('landman', ['2024-11-17', '2025-11-16'], { finishedAt: 50 }),
      // one season on Sky Atlantic: Nov 2024 + 24, due last month too
      show('jackal', ['2024-11-07'], {
        finishedAt: 40,
        network: { id: 1063, name: 'Sky Atlantic' },
      }),
      // Sep 2024 + 26 months: due in October
      show('sherwood', ['2022-06-13', '2024-08-25']),
      // its rhythm says this month, though its words start next month
      show('white-lotus', ['2021-07-11', '2022-10-30', '2025-02-16']),
      show('shrinking', ['2023-01-26', '2024-10-15', '2026-01-27']),
      // both January 2027: the favourite first
      show('apprentice', [
        '2022-01-06',
        '2023-01-05',
        '2024-02-01',
        '2025-01-30',
        '2026-01-29',
      ]),
      show(
        'january-favourite',
        ['2023-01-20', '2024-01-18', '2025-01-16', '2026-01-15'],
        { favourite: true },
      ),
      show('full-swing', [
        '2023-02-15',
        '2024-03-06',
        '2025-02-25',
        '2026-04-17',
      ]),
    ];

    expect(byExpectedReturn(shows, NOW).map((item) => item.id)).toEqual([
      'white-lotus',
      'landman',
      'jackal',
      'sherwood',
      'tokyo-swindlers',
      'january-favourite',
      'apprentice',
      'full-swing',
      'shrinking',
      'new-streamer',
      'night-manager',
      'ted-lasso',
    ]);
  });
});
