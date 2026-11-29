/** A run's episode lines always shown; past them "Show all N" opens the rest */
export const RUN_LINES = 3;

/**
 * The boxes a skipped day is sized from (`diaryStyles`): the card's head
 * (`DIARY_ROW_GRID`), 10px between rows (`DIARY_ROWS`), a run's 36px lines
 * and the run's foot (`DIARY_RUN`), and the pill under the lines
 * (`FOLD_PILL_SMALL`, 32px; 10px over it, 4px under it, a phone's 6px:
 * `DiaryEpisodes`).
 */
const HEAD = { desktop: 112, phone: 84 } as const;
const ROW_GAP = 10;
const LINE = 36;
const LIST_FOOT = { desktop: 8, phone: 6 } as const;
const PILL = { desktop: 10 + 32 + 4, phone: 10 + 32 + 6 } as const;

type Sized = Readonly<{ episodes: ReadonlyArray<unknown> }>;

const rowSize = (row: Sized, screen: 'desktop' | 'phone') => {
  const count = row.episodes.length;
  if (count < 2) {
    return HEAD[screen];
  }
  const lines = Math.min(count, RUN_LINES) * LINE + LIST_FOOT[screen];
  return HEAD[screen] + lines + (count > RUN_LINES ? PILL[screen] : 0);
};

const sizeOn = (rows: ReadonlyArray<Sized>, screen: 'desktop' | 'phone') =>
  rows.reduce(
    (total, row, index) =>
      total + rowSize(row, screen) + (index > 0 ? ROW_GAP : 0),
    0,
  );

/**
 * A day's rows' height as they render, for its skipped estimate
 * (`DIARY_DAY_SKIPPED`): the content box, without the day's own rule and
 * padding.
 */
export function daySize(rows: ReadonlyArray<Sized>) {
  return { desktop: sizeOn(rows, 'desktop'), phone: sizeOn(rows, 'phone') };
}
