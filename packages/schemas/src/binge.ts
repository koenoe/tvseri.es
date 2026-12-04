/**
 * A binge day: the season's size and the day all of it is out (null: not
 * dated yet); `parts` when it comes out in a few drops of several episodes
 * each ("In 3 parts")
 */
export type BingeDay = Readonly<{
  count: number;
  date: string | null;
  parts?: number;
}>;

/**
 * The season a member can wait out in full now, and its binge day
 * (`airingBingeOf`): what the Remote's B, the progress line's tail and the
 * season header read
 */
export type AiringBinge = BingeDay & Readonly<{ season: number }>;
