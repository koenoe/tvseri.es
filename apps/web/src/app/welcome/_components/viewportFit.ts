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
// Step 1: Services (`POPULAR_GRID_CLASS`: 3 cols <768px, 7 cols >=768px)
// Rows = clamp(floor((height - 500) / 138), 2, 5):
//   < 914px  → 2 rows (6 / 14)
//   >= 914px → 3 rows (9 / 21)
//   >= 1052px → 4 rows (12 / 28)
//   >= 1190px → 5 rows (15 / 35)
// ---------------------------------------------------------------------------

export const SERVICE_MAX_SLOTS = 35;

export const SERVICE_SLOT_INDICES: ReadonlyArray<number> = Array.from(
  { length: SERVICE_MAX_SLOTS },
  (_, index) => index,
);

export function serviceRestingCount(width: number, height: number): number {
  const cols = width >= 768 ? 7 : 3;
  const rows = clamp(Math.floor((height - 500) / 138), 2, 5);
  return cols * rows;
}

/**
 * Pure-CSS visibility class for a resting service tile/ghost at `index`
 * (0..34), matching `serviceRestingCount` at every width and height.
 */
export function serviceSlotClass(index: number): string {
  if (index < 6) {
    return '';
  }
  if (index < 9) {
    return 'max-md:hidden max-md:[@media(min-height:914px)]:flex';
  }
  if (index < 12) {
    return 'max-md:hidden max-md:[@media(min-height:1052px)]:flex';
  }
  if (index < 14) {
    return 'max-md:hidden max-md:[@media(min-height:1190px)]:flex';
  }
  if (index === 14) {
    return 'hidden max-md:[@media(min-height:1190px)]:flex md:[@media(min-height:914px)]:flex';
  }
  if (index < 21) {
    return 'hidden md:[@media(min-height:914px)]:flex';
  }
  if (index < 28) {
    return 'hidden md:[@media(min-height:1052px)]:flex';
  }
  return 'hidden md:[@media(min-height:1190px)]:flex';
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
