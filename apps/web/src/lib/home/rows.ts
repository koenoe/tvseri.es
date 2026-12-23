import { MIN_POSTERS } from '@tvseri.es/constants';
import type {
  BecauseYouWatched,
  BingeWall,
  LibraryIds,
  MoreGenre,
  NewRelease,
  Premiere,
  StillsPick,
  TvSeries,
  WhatsOnChannel,
} from '@tvseri.es/schemas';
import { leadFirst } from '@tvseri.es/utils';

import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';
import { librarySets } from '@/lib/marking/librarySets';
import { composeBingeWalls } from './bingeWall/compose';
import { type Claim, type Claimed, claimChain, claimRow } from './claims';

/**
 * Home's rows in claim order, each drawing no show a row above it already
 * draws (`claims.ts`). The one place that order and each row's rule live
 * (the page's order is `HOME_SLOTS`, `order.ts`):
 *
 * Spotlight → Continue watching and This week for you (yours, exempt, but
 * claim their shows) → Top Picks → Pick one (the seven dealt) → One season in
 * stills or the Countdown → New this week → Premieres → What's on; then What to
 * binge and the viewer's own rows, in page order: Because you watched, More
 * {genre}. They give way to every shared row, wherever they sit, so a shared
 * row waits only for the library and Continue watching.
 *
 * The stills claim before the two rows above them on the page: they have one
 * spare where a row has dozens, and the Countdown's premieres are Premieres'
 * own, which would leave it nothing.
 *
 * Signed out it runs over the shared reads (the cached plan, `loaders.ts`).
 * Signed in it runs again per request with the viewer's rows in their
 * places and their library (`_home/data/viewer.ts`): Top Picks leaves out
 * what they finished or have on their watchlist; Pick one deals only what
 * they haven't started or finished; What to binge puts
 * theirs first (`bingeWall/compose.ts`); New this week and Premieres keep the
 * viewer's own shows (a new season of a show you watch is the news).
 */

const ROW_LIMIT = 20;
export const SPOTLIGHT_COUNT = 10;
/** The cards dealt: the day's seven, or the first seven new to the viewer */
const PICK_DEAL = 7;

type Shows = ReadonlyArray<TvSeries>;
type Read<T> = Promise<T | Unavailable>;

/** The reads every visitor's Home is built from (cached, the same for everyone) */
export type SharedSources = Readonly<{
  spotlight: Read<Shows>;
  topPicks: Read<Shows>;
  /** The day's rotation of the top rated list */
  pick: Read<Shows>;
  /** The day's season, then a spare */
  stills: Read<ReadonlyArray<StillsPick>>;
  /** The next big premieres when the first is near, as `premieres`; else [] */
  countdown: Read<ReadonlyArray<Premiere>>;
  newThisWeek: Read<ReadonlyArray<NewRelease>>;
  /** As seen on the page's day, each with a backdrop */
  premieres: Read<ReadonlyArray<Premiere>>;
  whatsOn: Read<ReadonlyArray<WhatsOnChannel>>;
  /** What would fill each wall, best first: more than a wall draws */
  bingeWall: Read<ReadonlyArray<BingeWall>>;
}>;

/** A signed-in viewer's own reads, per request */
export type ViewerSources = Readonly<{
  /** null: unreadable, so nothing is left out for it */
  library: Promise<LibraryIds | null>;
  continueWatching: Promise<ReadonlyArray<number>>;
  thisWeek: Promise<ReadonlyArray<number>>;
  /** Their own seasons and watchlist by wall; []: none, or unreadable */
  bingeWall: Promise<ReadonlyArray<BingeWall>>;
  becauseYouWatched: Promise<BecauseYouWatched>;
  moreGenre: Promise<MoreGenre>;
}>;

/** What the stills' slot draws: a season's, or the Countdown when a big premiere is near */
export type StillsSlotRow =
  | Readonly<{ kind: 'countdown'; premieres: ReadonlyArray<Premiere> }>
  | Readonly<{ kind: 'stills'; pick: StillsPick }>;

export type HomeRows = Readonly<{
  spotlight: Read<Shows>;
  topPicks: Read<Shows>;
  pick: Read<Shows>;
  bingeWall: Read<ReadonlyArray<BingeWall>>;
  becauseYouWatched: Promise<BecauseYouWatched | null>;
  stills: Read<StillsSlotRow | null>;
  newThisWeek: Read<ReadonlyArray<NewRelease>>;
  premieres: Read<ReadonlyArray<Premiere>>;
  whatsOn: Read<ReadonlyArray<WhatsOnChannel>>;
  moreGenre: Promise<MoreGenre | null>;
}>;

/** The shows a viewer isn't offered: per row, from their library */
type LeaveOut = (id: number) => boolean;

type Rules = Readonly<{
  /** Finished or on the watchlist: Top Picks */
  topPicks?: LeaveOut;
  /**
   * Pick one deals only shows they haven't started or finished; one on
   * their watchlist stays (a pick from it answers "can't decide")
   */
  pick?: LeaveOut;
  /** What to binge's shared part: not one they started, finished or stopped */
  wall?: LeaveOut;
  /** On their watchlist: What to binge says so */
  saved?: (id: number) => boolean;
}>;

function rulesFor(ids: LibraryIds | null): Rules {
  if (!ids) {
    return {};
  }
  const { inProgress, watched, watchlist } = librarySets(ids);
  const pick = (id: number) => watched.has(id) || inProgress.has(id);
  const stopped = new Set(ids.stopped);
  return {
    pick,
    saved: (id) => watchlist.has(id),
    topPicks: (id) => watched.has(id) || watchlist.has(id),
    wall: (id) => pick(id) || stopped.has(id),
  };
}

const seriesId = (item: Readonly<{ series: Readonly<{ id: number }> }>) =>
  item.series.id;
const ownId = (item: Readonly<{ id: number }>) => item.id;

/** An unavailable read draws its failed state and claims nothing */
const unless = <T, D>(
  read: T | Unavailable,
  claimed: Claimed,
  step: (value: T) => Claim<D>,
): Claim<D | Unavailable> =>
  isUnavailable(read) ? { claimed, shown: read } : step(read);

const showsRow =
  (rule: Readonly<{ leaveOut?: LeaveOut; limit: number; min?: number }>) =>
  (read: Shows | Unavailable, claimed: Claimed) =>
    unless(read, claimed, (shows) =>
      claimRow(claimed, shows, { idOf: ownId, ...rule }),
    );

/** The shows picked like one of theirs; that one is on screen too, in the title */
const picksRow = (
  data: BecauseYouWatched,
  claimed: Claimed,
): Claim<BecauseYouWatched | null> => {
  if (!data.source) {
    return { claimed, shown: null };
  }
  const row = claimRow(claimed, data.items, {
    anchors: [data.source.id],
    idOf: seriesId,
    limit: ROW_LIMIT,
  });
  return {
    claimed: row.claimed,
    shown: row.shown.length > 0 ? { ...data, items: row.shown } : null,
  };
};

const genreRow = (
  data: MoreGenre,
  claimed: Claimed,
): Claim<MoreGenre | null> => {
  const row = claimRow(claimed, data.items, { idOf: ownId, limit: ROW_LIMIT });
  return {
    claimed: row.claimed,
    shown: row.shown.length > 0 ? { ...data, items: row.shown } : null,
  };
};

/**
 * The Countdown when one is due, else the first season whose series no row
 * above draws. When they all are, the first anyway: the day's list is one or
 * two long, and a series seen twice beats a day without the stills. The next
 * big premieres of the day’s list stand in for one already drawn above.
 */
function stillsRow(
  stills: ReadonlyArray<StillsPick> | Unavailable,
  due: ReadonlyArray<Premiere>,
  premieres: ReadonlyArray<Premiere>,
  claimed: Claimed,
): Claim<StillsSlotRow | null | Unavailable> {
  if (due.length > 0) {
    // a premiere of both lists is claimed once, in the first's place
    const row = claimRow(
      claimed,
      [...due, ...premieres.filter((premiere) => premiere.isBig)],
      { idOf: seriesId, limit: due.length },
    );
    if (row.shown.length > 0) {
      return {
        claimed: row.claimed,
        shown: { kind: 'countdown', premieres: row.shown },
      };
    }
  }
  return unless(stills, claimed, (picks) => {
    const row = claimRow(claimed, picks, { idOf: seriesId, limit: 1 });
    const pick = row.shown[0] ?? picks[0];
    return {
      claimed: row.claimed,
      shown: pick ? { kind: 'stills', pick } : null,
    };
  });
}

/**
 * What's on: each channel shows the first of its picks no row above shows
 * (nor a channel before it), so it stays on the remote; it steps aside
 * only when a row above shows every one. Its spare picks stay behind.
 */
function whatsOnRow(
  claimed: Claimed,
  channels: ReadonlyArray<WhatsOnChannel>,
): Claim<ReadonlyArray<WhatsOnChannel>> {
  const shown: WhatsOnChannel[] = [];
  let soFar = claimed;
  for (const channel of channels) {
    const pick = claimRow(soFar, [channel.series, ...(channel.others ?? [])], {
      idOf: ownId,
      limit: 1,
    });
    const [series] = pick.shown;
    if (series) {
      shown.push({ network: channel.network, series });
      soFar = pick.claimed;
    }
  }
  return { claimed: soFar, shown };
}

/** `claimed`, and the series What to binge draws */
const withWalls = (
  claimed: Claimed,
  walls: ReadonlyArray<BingeWall> | Unavailable,
): Claimed =>
  isUnavailable(walls)
    ? claimed
    : new Set([
        ...claimed,
        ...walls.flatMap(({ picks }) => picks.map(seriesId)),
      ]);

/** Everyone's part of What to binge, and what the member's own is added by */
type EveryonesWalls = Readonly<{
  above: Claimed;
  rules: Rules;
  walls: ReadonlyArray<BingeWall> | Unavailable;
}>;

const composeWalls = (
  mine: ReadonlyArray<BingeWall>,
  shared: ReadonlyArray<BingeWall>,
  claimed: Claimed,
  { saved = () => false, wall: leaveOut = () => false }: Rules,
) => composeBingeWalls(mine, shared, { claimed, leaveOut, saved });

const everyonesWalls = (
  read: ReadonlyArray<BingeWall> | Unavailable,
  above: Claimed,
  rules: Rules,
): Claim<EveryonesWalls> => {
  const walls = isUnavailable(read)
    ? read
    : composeWalls([], read, above, rules);
  return { claimed: withWalls(above, walls), shown: { above, rules, walls } };
};

/**
 * The viewer's own picks that are not on another of everyone's walls. One
 * that is stays there, marked as theirs: moved, it would leave that wall a
 * picture short, or below the least a wall can have.
 */
const withoutMoves = (
  mine: ReadonlyArray<BingeWall>,
  walls: ReadonlyArray<BingeWall>,
): ReadonlyArray<BingeWall> => {
  const placed = new Map(
    walls.flatMap(({ key, picks }) =>
      picks.map(({ series }) => [series.id, key] as const),
    ),
  );
  return mine.map(({ key, picks }) => ({
    key,
    picks: picks.filter(({ series }) => (placed.get(series.id) ?? key) === key),
  }));
};

/**
 * What to binge: the viewer's own first, then everyone's, and of everyone's
 * only what would be up without theirs. So the rows that give way to the
 * wall know its series before the viewer's own part is read, and never wait
 * for it. With everyone's unavailable, the viewer's own are drawn when they
 * are enough.
 */
function withOwnWalls(
  mine: ReadonlyArray<BingeWall>,
  { above, rules, walls }: EveryonesWalls,
): ReadonlyArray<BingeWall> | Unavailable {
  if (isUnavailable(walls)) {
    const own = composeWalls(mine, [], above, rules);
    return own.length === 0 ? walls : own;
  }
  return composeWalls(withoutMoves(mine, walls), walls, above, rules);
}

const NONE: Promise<null> = Promise.resolve(null);

const orNone = <T>(read: ReadonlyArray<T> | Unavailable): ReadonlyArray<T> =>
  isUnavailable(read) ? [] : read;

/**
 * A personal row whose own read has nothing to draw is null at once: it
 * never waits for the rows above it, so its placeholder goes as soon as it
 * would have before
 */
const unlessEmpty = <T, D>(
  read: Promise<T>,
  empty: (value: T) => boolean,
  planned: Promise<D>,
): Promise<D | null> => read.then((value) => (empty(value) ? null : planned));

/**
 * Plans Home's rows. Each row is its own promise (a section awaits only its
 * own); without `viewer`, the rows every signed-out visitor gets.
 */
export function planHome(
  shared: SharedSources,
  viewer?: ViewerSources,
): HomeRows {
  const chain = claimChain();
  const library = viewer?.library ?? NONE;
  const withRules = <T>(read: Promise<T>) =>
    Promise.all([read, library]).then(
      ([value, ids]) => [value, rulesFor(ids)] as const,
    );

  const spotlight = chain.row(
    shared.spotlight,
    showsRow({ limit: SPOTLIGHT_COUNT }),
  );
  if (viewer) {
    // the viewer's own state in their order, so never skipped, but no row
    // below repeats it: Continue watching, then This week for you
    for (const own of [viewer.continueWatching, viewer.thisWeek]) {
      chain.row(own, (ids, claimed) =>
        claimRow(
          claimed,
          ids.map((id) => ({ id })),
          { exempt: true, idOf: ownId },
        ),
      );
    }
  }
  const topPicks = chain.row(withRules(shared.topPicks), ([read, rules], c) =>
    showsRow({ leaveOut: rules.topPicks, limit: ROW_LIMIT })(read, c),
  );
  const pick = chain.row(withRules(shared.pick), ([read, rules], c) =>
    showsRow({ leaveOut: rules.pick, limit: PICK_DEAL })(read, c),
  );
  const stills = chain.row(
    Promise.all([shared.stills, shared.countdown, shared.premieres]),
    ([read, due, premieres], c) =>
      stillsRow(read, orNone(due), orNone(premieres), c),
  );
  const newThisWeek = chain.row(shared.newThisWeek, (read, c) =>
    unless(read, c, (items) => {
      const row = claimRow(c, items, { idOf: seriesId, min: MIN_POSTERS });
      return { ...row, shown: leadFirst(row.shown) };
    }),
  );
  const premieres = chain.row(shared.premieres, (read, c) =>
    unless(read, c, (items) =>
      claimRow(c, items, {
        idOf: seriesId,
        limit: ROW_LIMIT,
        min: MIN_POSTERS,
      }),
    ),
  );
  const whatsOn = chain.row(shared.whatsOn, (read, c) =>
    unless(read, c, (channels) => whatsOnRow(c, channels)),
  );
  const everyones = chain.row(withRules(shared.bingeWall), ([read, rules], c) =>
    everyonesWalls(read, c, rules),
  );
  const bingeWall = Promise.all([
    viewer?.bingeWall.catch(() => []) ?? [],
    everyones,
  ]).then(([mine, walls]) => withOwnWalls(mine, walls));
  // a section nobody draws must not fail the request
  bingeWall.catch(() => undefined);
  const becauseYouWatched = viewer
    ? unlessEmpty(
        viewer.becauseYouWatched,
        (data) => !data.source || data.items.length === 0,
        chain.row(viewer.becauseYouWatched, picksRow),
      )
    : NONE;
  const moreGenre = viewer
    ? unlessEmpty(
        viewer.moreGenre,
        (data) => !data.genre || data.items.length === 0,
        chain.row(viewer.moreGenre, genreRow),
      )
    : NONE;

  return {
    becauseYouWatched,
    bingeWall,
    moreGenre,
    newThisWeek,
    pick,
    premieres,
    spotlight,
    stills,
    topPicks,
    whatsOn,
  };
}
