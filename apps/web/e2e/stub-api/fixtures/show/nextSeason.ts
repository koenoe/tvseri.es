import type {
  NextSeasonOutlook,
  NoDateYetItem,
  ReturnEstimate,
} from '@tvseri.es/schemas';

/**
 * "Next season, probably": invented shows with the estimates the API works
 * out (`returnOutlook`), written out as it answers them on the stub's
 * "today" (2026-11-12). The show pages are the catalogue's
 * `NEXT_SEASON_LAB_IDS`; alex's calendar lists every case in No date yet.
 */

export const NEXT_SEASON_LAB_IDS = {
  /** S21 dated: Thu Jan 28, 2027 */
  dated: 930_003,
  /** Gaps of 11 to 41 months: no estimate */
  irregular: 930_002,
  /** Seasons 16–28 months apart: S04, probably 2027 (Low) */
  probably: 930_001,
} as const;

/** Every January or February since 2022: probably Jan 2027 */
const HIGH: ReturnEstimate = {
  basis: { kind: 'month', months: [1, 2], since: 2022 },
  centre: '2027-01',
  confidence: 'high',
  late: false,
  window: { from: '2027-01', to: '2027-01' },
};

const MEDIUM: ReturnEstimate = {
  basis: { count: 2, kind: 'gaps', max: 21, min: 15 },
  centre: '2027-07',
  confidence: 'medium',
  late: false,
  window: { from: '2027-04', to: '2027-10' },
};

const LOW: ReturnEstimate = {
  basis: { count: 2, kind: 'gaps', max: 28, min: 16 },
  centre: '2026-12',
  confidence: 'low',
  late: false,
  window: { from: '2027-01', to: '2027-06' },
};

const LOW_TWO_YEARS: ReturnEstimate = {
  basis: { count: 4, kind: 'gaps', max: 29, min: 16 },
  centre: '2027-08',
  confidence: 'low',
  late: false,
  window: { from: '2027-07', to: '2028-08' },
};

const LATE: ReturnEstimate = {
  basis: { count: 1, kind: 'gaps', max: 12, min: 12 },
  centre: '2026-10',
  confidence: 'low',
  late: true,
  window: { from: '2026-10', to: '2026-10' },
};

/** One season on Netflix, its coming one listed with 9 episodes */
const LISTED: ReturnEstimate = {
  basis: { kind: 'network', months: 22, network: 'Netflix' },
  centre: '2027-03',
  confidence: 'medium',
  late: false,
  listed: 9,
  window: { from: '2027-01', to: '2027-09' },
};

/** The show pages' Next season, by id */
export const NEXT_SEASON_OUTLOOKS: Readonly<Record<number, NextSeasonOutlook>> =
  {
    [NEXT_SEASON_LAB_IDS.dated]: { date: '2027-01-28', season: 21 },
    [NEXT_SEASON_LAB_IDS.irregular]: {
      estimate: null,
      irregular: { max: 41, min: 11 },
      season: 5,
    },
    [NEXT_SEASON_LAB_IDS.probably]: { estimate: LOW, season: 4 },
  };

const tile = (
  seriesId: number,
  title: string,
  nextSeason: number,
  estimate: ReturnEstimate | null,
  lastAired: string,
  extra: Partial<NoDateYetItem> = {},
): NoDateYetItem => ({
  estimate,
  lastAired,
  nextSeason,
  posterImage: '',
  seriesId,
  slug: title.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-'),
  state: 'renewed',
  title,
  ...extra,
});

/** No date yet's every case, likeliest back first as the API orders them */
export const nextSeasonNoDateYet = (): ReadonlyArray<NoDateYetItem> => [
  tile(NEXT_SEASON_LAB_IDS.probably, 'Salt Flats', 4, LOW, '2025-04-06'),
  tile(930_004, 'Long Acre', 3, LATE, '2025-12-21'),
  tile(930_005, 'Last Orders', 21, HIGH, '2026-04-02'),
  tile(930_006, 'Cold Harbour', 2, LISTED, '2025-06-26', {
    listedEpisodes: 9,
  }),
  tile(930_007, 'Small Hours', 4, MEDIUM, '2026-04-01'),
  tile(930_008, 'Far Shore', 6, LOW_TWO_YEARS, '2026-05-28'),
  tile(930_009, 'Split Ends', 3, null, '2026-06-11', { resumes: true }),
  tile(
    NEXT_SEASON_LAB_IDS.irregular,
    'Greenfield Rovers',
    5,
    null,
    '2026-10-06',
  ),
];
