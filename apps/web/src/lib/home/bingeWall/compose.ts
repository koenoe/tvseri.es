import {
  BINGE_WALL_KEYS,
  type BingePick,
  type BingeWall,
  type BingeWallKey,
} from '@tvseri.es/schemas';

/** Tonight is the smallest wall, and lies in the corner of the next */
const MOST: Readonly<Record<BingeWallKey, number>> = {
  month: 4,
  season: 4,
  tonight: 3,
  weekend: 4,
};
/** Fewer pictures than this isn't a wall */
const LEAST_PICKS = 3;
/** One wall has nothing to scale to */
const LEAST_WALLS = 2;

export type WallRules = Readonly<{
  /** The series Home's rows above draw */
  claimed: ReadonlySet<number>;
  /** Series this viewer isn't offered: started or finished */
  leaveOut: (id: number) => boolean;
  /** On the viewer's watchlist, however it got on the wall */
  saved: (id: number) => boolean;
}>;

type Dealt = { key: BingeWallKey; picks: BingePick[] };

const picksFor = (walls: ReadonlyArray<BingeWall>, key: BingeWallKey) =>
  walls.flatMap((wall) => (wall.key === key ? wall.picks : []));

/**
 * What is on the wall: the member's own picks (`mine`, none signed out)
 * first, then everyone's (`shared`), a series in one place only. The wall
 * with the fewest left to choose from is filled first, so a long list never
 * empties a short one. A wall short of three is left out; with one
 * wall left there is nothing to draw.
 */
export function composeBingeWalls(
  mine: ReadonlyArray<BingeWall>,
  shared: ReadonlyArray<BingeWall>,
  { claimed, leaveOut, saved }: WallRules,
): ReadonlyArray<BingeWall> {
  const placed = new Set<number>();
  const dealt = BINGE_WALL_KEYS.map((key): Dealt => ({ key, picks: [] }));

  const deal = (
    walls: ReadonlyArray<BingeWall>,
    allowed: (pick: BingePick) => boolean,
  ) => {
    const left = (key: BingeWallKey) =>
      picksFor(walls, key).filter(
        (pick) => allowed(pick) && !placed.has(pick.series.id),
      );
    const waiting = new Set(dealt);
    while (waiting.size > 0) {
      const [next] = [...waiting]
        .map((wall) => ({ choices: left(wall.key), wall }))
        .sort((a, b) => a.choices.length - b.choices.length);
      if (!next) {
        return;
      }
      const { choices, wall } = next;
      waiting.delete(wall);
      for (const pick of choices) {
        // one list may hold it twice: a series they're in and saved
        if (wall.picks.length < MOST[wall.key] && !placed.has(pick.series.id)) {
          placed.add(pick.series.id);
          wall.picks.push(pick);
        }
      }
    }
  };

  // what is left of a season you're in is your own state, as Continue
  // watching is: it stays, whatever the rows above draw
  deal(
    mine,
    ({ own, series }) => own === 'watching' || !claimed.has(series.id),
  );
  deal(shared, ({ series }) => !claimed.has(series.id) && !leaveOut(series.id));

  const walls = dealt
    .filter(({ picks }) => picks.length >= LEAST_PICKS)
    .map(
      ({ key, picks }): BingeWall => ({
        key,
        picks: picks.map((pick) =>
          pick.own === null && saved(pick.series.id)
            ? { ...pick, own: 'watchlist' }
            : pick,
        ),
      }),
    );
  return walls.length >= LEAST_WALLS ? walls : [];
}
