/**
 * Shared viewport-height-adaptive row rules for Welcome and its static
 * skeleton (`WelcomeSkeleton`). Keeping both the CSS media-query classes
 * (evaluated on frame 0 before JS hydrates) and the JS calculators in one
 * server-safe module guarantees zero layout shift from skeleton → SSR →
 * hydration → resize.
 */

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

// ---------------------------------------------------------------------------
// Step 1: Services (`PICK_GRID_CLASS`: 3 cols <768px, 5 <1024px, 7 from 1024)
// A row is 124px (a tile and its gap). From md up the card must end above
// the floating Skip, so a row shows once the viewport is tall enough for it
// (measured at 768 and 1024: head, card chrome, Skip and 16px between):
//   md to lg (a two-line title): 1 row, 2 from 926px, 3 from 1050, 4 from 1174, 5 from 1298
//   from lg (a one-line title):  1 row, 2 from 862px, 3 from 986, 4 from 1110, 5 from 1234
// A phone keeps two rows at least (its Skip takes the row under the card):
//   2 rows, 3 from 914px, 4 from 1052, 5 from 1190
// Shorter than one row needs, the step scrolls, as every step does.
// ---------------------------------------------------------------------------

export const SERVICE_MAX_SLOTS = 35;

export const SERVICE_SLOT_INDICES: ReadonlyArray<number> = Array.from(
  { length: SERVICE_MAX_SLOTS },
  (_, index) => index,
);

/**
 * Per width range: its columns, the rows always shown, and from which
 * height each next row shows, with the class that shows a tile there.
 * Literal strings, so Tailwind finds them.
 */
const SERVICE_RANGES = [
  {
    cols: 3,
    min: 2,
    rows: [
      [0, 'max-md:flex'],
      [914, 'max-md:[@media(min-height:914px)]:flex'],
      [1052, 'max-md:[@media(min-height:1052px)]:flex'],
      [1190, 'max-md:[@media(min-height:1190px)]:flex'],
    ],
  },
  {
    cols: 5,
    min: 1,
    rows: [
      [0, 'md:max-lg:flex'],
      [926, 'md:max-lg:[@media(min-height:926px)]:flex'],
      [1050, 'md:max-lg:[@media(min-height:1050px)]:flex'],
      [1174, 'md:max-lg:[@media(min-height:1174px)]:flex'],
      [1298, 'md:max-lg:[@media(min-height:1298px)]:flex'],
    ],
  },
  {
    cols: 7,
    min: 1,
    rows: [
      [0, 'lg:flex'],
      [862, 'lg:[@media(min-height:862px)]:flex'],
      [986, 'lg:[@media(min-height:986px)]:flex'],
      [1110, 'lg:[@media(min-height:1110px)]:flex'],
      [1234, 'lg:[@media(min-height:1234px)]:flex'],
    ],
  },
] as const;

const rangeAt = (width: number) =>
  width >= 1024
    ? SERVICE_RANGES[2]
    : width >= 768
      ? SERVICE_RANGES[1]
      : SERVICE_RANGES[0];

export function serviceRestingCount(width: number, height: number): number {
  const range = rangeAt(width);
  const rows =
    range.min -
    1 +
    range.rows.filter(([minHeight]) => height >= minHeight).length;
  return range.cols * rows;
}

/**
 * Pure-CSS visibility class for a resting service tile/ghost at `index`
 * (0..34), matching `serviceRestingCount` at every width and height.
 */
export function serviceSlotClass(index: number): string {
  // per range, the class that shows this tile's row, '' when always shown,
  // null when never
  const shows = SERVICE_RANGES.map(({ cols, min, rows }) => {
    const row = Math.ceil((index + 1) / cols);
    if (row <= min) {
      return '';
    }
    return rows[row - min]?.[1] ?? null;
  });
  if (shows.every((show) => show === '')) {
    return '';
  }
  return [
    'hidden',
    ...shows.map((show, range) =>
      show === '' ? (SERVICE_RANGES[range]?.rows[0][1] ?? '') : show,
    ),
  ]
    .filter((token): token is string => Boolean(token))
    .join(' ');
}

// ---------------------------------------------------------------------------
// Steps 2 & 3: Watching / Watched (`WELCOME_POSTER_GRID`: 3 / 4 / 6 cols)
// Rows = clamp(ceil((height - 340) / 310), 2, 4):
//   <= 960px  → 2 rows (6 / 8 / 12)
//   <= 1270px → 3 rows (9 / 12 / 18)
//   >= 1271px → 4 rows (12 / 16 / 24)
// ---------------------------------------------------------------------------

export const POSTER_MAX_SLOTS = 24;

export const POSTER_SLOT_INDICES: ReadonlyArray<number> = Array.from(
  { length: POSTER_MAX_SLOTS },
  (_, index) => index,
);

export function posterTargetCount(width: number, height: number): number {
  const cols = width >= 1024 ? 6 : width >= 768 ? 4 : 3;
  const rows = clamp(Math.ceil((height - 340) / 310), 2, 4);
  return cols * rows;
}

/**
 * Pure-CSS visibility class for a poster skeleton tile at `index` (0..23),
 * matching `posterTargetCount` at every width and height.
 */
export function posterSlotClass(index: number): string {
  if (index < 6) {
    return '';
  }
  if (index < 8) {
    return 'hidden max-md:[@media(min-height:961px)]:flex md:flex';
  }
  if (index === 8) {
    return 'hidden [@media(min-height:961px)]:flex lg:flex';
  }
  if (index < 12) {
    return 'hidden max-md:[@media(min-height:1271px)]:flex md:[@media(min-height:961px)]:flex lg:flex';
  }
  if (index < 16) {
    return 'hidden md:max-lg:[@media(min-height:1271px)]:flex lg:[@media(min-height:961px)]:flex';
  }
  if (index < 18) {
    return 'hidden lg:[@media(min-height:961px)]:flex';
  }
  return 'hidden lg:[@media(min-height:1271px)]:flex';
}

// ---------------------------------------------------------------------------
// Step 5: History (6 syncable services total, never leaving 1 behind More)
//   < 944px  → 3 cards (More · 3)
//   < 1060px → 4 cards (More · 2)
//   >= 1060px → all 6 cards (no More button)
// ---------------------------------------------------------------------------

export const HISTORY_MAX_SLOTS = 6;

export const HISTORY_SLOT_INDICES: ReadonlyArray<number> = Array.from(
  { length: HISTORY_MAX_SLOTS },
  (_, index) => index,
);

export const HISTORY_MORE_CLASS = '[@media(min-height:1060px)]:hidden';

/** Three cards always show: the step fits a short screen with them */
const HISTORY_AT_REST = 3;

export function historyFitCount(height: number, total: number): number {
  const least = Math.min(HISTORY_AT_REST, total);
  const fit = clamp(Math.floor((height - 480) / 116), least, total);
  // Never leave a single orphan card behind "More services"
  return total - fit === 1 ? total : fit;
}

/**
 * Pure-CSS visibility class for a collapsed History service card/ghost at
 * `index` (0..5), matching `historyFitCount` on frame 0 with zero shift.
 */
export function historySlotClass(index: number): string {
  if (index < 3) {
    return '';
  }
  if (index === 3) {
    return 'hidden [@media(min-height:944px)]:block';
  }
  return 'hidden [@media(min-height:1060px)]:block';
}
