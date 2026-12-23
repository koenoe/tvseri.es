import { MIN_POSTERS } from '@tvseri.es/constants';
import type {
  BecauseYouWatched,
  BingeWall,
  ConnectedPath,
  DidYouKnowFact,
  Feature,
  LibraryIds,
  MoreGenre,
  NewRelease,
  Premiere,
  Toy,
  TvSeries,
  WhatsOnChannel,
} from '@tvseri.es/schemas';
import { factDeck, leadFirst } from '@tvseri.es/utils';

import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';
import { isNewToViewer, librarySets } from '@/lib/marking/librarySets';
import { composeBingeWalls } from './bingeWall/compose';
import { type Claim, type Claimed, claimChain, claimRow } from './claims';
import { endOf, startOf } from './viewerPaths';

/**
 * Home's rows in claim order, each drawing no show a row above it already
 * draws (`claims.ts`). The one place that order and each row's rule live
 * (the page's order is `HOME_SLOTS`, `order.ts`):
 *
 * Spotlight → Continue watching and This week for you (yours, exempt, but
 * claim their shows) → Top Picks → Pick one (the seven dealt) → Hidden gems → the feature → New this
 * week → Premieres → the toy; then What to binge and the viewer's own rows,
 * in page order: Because you watched, If you liked X (in the toy's slot on
 * its days), More {genre}. They give way to every shared row, wherever they
 * sit, so a shared row waits only for the library and Continue watching; a
 * toy If you liked hides claims nothing.
 *
 * Signed out it runs over the shared reads (the cached plan, `loaders.ts`).
 * Signed in it runs again per request with the viewer's rows in their
 * places and their library (`_home/data/viewer.ts`): Top Picks and Hidden
 * gems leave out what they finished or have on their watchlist; Pick one
 * deals only what they haven't started or finished; Versus and Connected
 * by's ends only what is in none of their lists; What to binge puts theirs
 * first (`bingeWall/compose.ts`); New this week and Premieres keep the
 * viewer's own shows (a new season of a show you watch is the news).
 */

const ROW_LIMIT = 20;
export const SPOTLIGHT_COUNT = 10;
/** The cards dealt: the day's seven, or the first seven new to the viewer */
const PICK_DEAL = 7;
const IF_YOU_LIKED_SHOWN = 4;
const PATHS_SHOWN = 3;

type Shows = ReadonlyArray<TvSeries>;
type Read<T> = Promise<T | Unavailable>;

/** The reads every visitor's Home is built from (cached, the same for everyone) */
export type SharedSources = Readonly<{
  spotlight: Read<Shows>;
  topPicks: Read<Shows>;
  /** The day's rotation of the top rated list */
  pick: Read<Shows>;
  hiddenGems: Read<Shows>;
  feature: Read<Feature | null>;
  newThisWeek: Read<ReadonlyArray<NewRelease>>;
  /** As seen on the page's day, each with a backdrop */
  premieres: Read<ReadonlyArray<Premiere>>;
  toy: Read<Toy | null>;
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
  /** null: not an If you liked day */
  ifYouLiked: Promise<BecauseYouWatched | null> | null;
  moreGenre: Promise<MoreGenre>;
  /** Connected by from the viewer's own start; none on other days */
  ownPaths: Promise<ReadonlyArray<ConnectedPath>>;
  /**
   * How long the toy slot waits for If you liked's plan, which waits for
   * its read and Because you watched's (`_home/data/viewer.ts`: the plan's wait); past
   * it the slot draws the toy. Without it, as long as the reads take.
   */
  inTime?: <T>(plan: Promise<T>, fallback: T) => Promise<T>;
}>;

/** What the toy slot draws: the toy of the day, or signed in on its days, If you liked X */
export type ToySlotRow =
  | Readonly<{ kind: 'toy'; toy: Toy }>
  | Readonly<{ data: BecauseYouWatched; kind: 'if-you-liked' }>;

export type HomeRows = Readonly<{
  spotlight: Read<Shows>;
  topPicks: Read<Shows>;
  pick: Read<Shows>;
  bingeWall: Read<ReadonlyArray<BingeWall>>;
  becauseYouWatched: Promise<BecauseYouWatched | null>;
  hiddenGems: Read<Shows>;
  feature: Read<Feature | null>;
  newThisWeek: Read<ReadonlyArray<NewRelease>>;
  premieres: Read<ReadonlyArray<Premiere>>;
  toy: Read<ToySlotRow | null>;
  moreGenre: Promise<MoreGenre | null>;
}>;

/** The shows a viewer isn't offered: per row, from their library */
type LeaveOut = (id: number) => boolean;

type Rules = Readonly<{
  /** Finished or on the watchlist: Top Picks, Hidden gems */
  page?: LeaveOut;
  /**
   * Pick one deals only shows they haven't started or finished; one on
   * their watchlist stays (a pick from it answers "can't decide")
   */
  pick?: LeaveOut;
  /** In none of their lists: Versus, Connected by's ends */
  unseen?: LeaveOut;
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
  const page = (id: number) => watched.has(id) || watchlist.has(id);
  const pick = (id: number) => watched.has(id) || inProgress.has(id);
  const stopped = new Set(ids.stopped);
  return {
    page,
    pick,
    saved: (id) => watchlist.has(id),
    unseen: (id) => !isNewToViewer(ids, id),
    wall: (id) => pick(id) || stopped.has(id),
  };
}

const seriesId = (item: Readonly<{ series: Readonly<{ id: number }> }>) => [
  item.series.id,
];
const ownId = (item: Readonly<{ id: number }>) => [item.id];

/**
 * Did you know's facts dealt again by the API's rule (`factDeck`), each show
 * keeping the minutes it was timed by
 */
const dealAgain = (facts: ReadonlyArray<DidYouKnowFact>) => {
  const runtimes = new Map(
    facts.map((fact) => [fact.series.id, fact.episodeRuntime]),
  );
  return factDeck(
    facts.map((fact) => fact.series),
    (id) => runtimes.get(id),
  );
};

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
      claimRow(claimed, shows, { idsOf: ownId, ...rule }),
    );

/** The personal rows' shape: a source show and picks like it */
const picksRow = (
  data: BecauseYouWatched | null,
  claimed: Claimed,
  limit: number,
): Claim<BecauseYouWatched | null> => {
  if (!data?.source) {
    return { claimed, shown: null };
  }
  const row = claimRow(claimed, data.items, {
    anchors: [data.source.id],
    idsOf: seriesId,
    limit,
  });
  return row.shown.length > 0
    ? { claimed: row.claimed, shown: { ...data, items: row.shown } }
    : { claimed, shown: null };
};

/** A feature that draws one show takes the first of its picks no row above draws */
function onePick<P extends Readonly<{ series: TvSeries }>>(
  picks: ReadonlyArray<P>,
  claimed: Claimed,
): Claim<P | null> {
  const row = claimRow(claimed, picks, { idsOf: seriesId, limit: 1 });
  return { claimed: row.claimed, shown: row.shown[0] ?? null };
}

function featureRow(
  feature: Feature,
  premieres: ReadonlyArray<Premiere>,
  claimed: Claimed,
): Claim<Feature | null> {
  switch (feature.kind) {
    case 'archive': {
      const { alternates = [], kind, ...pick } = feature;
      const row = onePick([pick, ...alternates], claimed);
      return { ...row, shown: row.shown && { ...row.shown, kind } };
    }
    case 'stills': {
      const { alternates = [], kind, ...pick } = feature;
      const row = onePick([pick, ...alternates], claimed);
      return { ...row, shown: row.shown && { ...row.shown, kind } };
    }
    case 'did-you-know': {
      const row = claimRow(claimed, feature.facts, { idsOf: seriesId });
      // a dropped fact can leave two of a kind side by side: the shows left
      // are dealt again by the API's rule
      const facts =
        row.shown.length < feature.facts.length
          ? dealAgain(row.shown)
          : row.shown;
      return {
        claimed: row.claimed,
        shown: facts.length > 0 ? { ...feature, facts } : null,
      };
    }
    case 'countdown': {
      // the next big premieres of the day's list stand in for one already drawn above
      const own = new Set(feature.premieres.map((each) => each.series.id));
      const more = premieres.filter(
        (each) =>
          each.isBig && !!each.series.backdropImage && !own.has(each.series.id),
      );
      const row = claimRow(claimed, [...feature.premieres, ...more], {
        idsOf: seriesId,
        limit: feature.premieres.length,
      });
      return {
        claimed: row.claimed,
        shown:
          row.shown.length > 0 ? { ...feature, premieres: row.shown } : null,
      };
    }
  }
}

/** The shows of a path a row above could draw: the start is its anchor */
const pathPicks = (path: ConnectedPath) =>
  path.nodes.flatMap((node, index) =>
    node.type === 'show' && index > 0 ? [node.series.id] : [],
  );

/** Connected by: the first start (the viewer's own, then the day's) with a path left */
function pathsRow(
  starts: ReadonlyArray<ReadonlyArray<ConnectedPath>>,
  claimed: Claimed,
  rules: Rules,
): Claim<ReadonlyArray<ConnectedPath>> {
  for (const paths of starts) {
    const offered = rules.unseen
      ? paths.filter((path) => {
          const end = endOf(path);
          return end !== undefined && !rules.unseen?.(end.id);
        })
      : paths;
    const start = offered[0] && startOf(offered[0]);
    const row = claimRow(claimed, offered, {
      anchors: start ? [start.id] : [],
      idsOf: pathPicks,
      limit: PATHS_SHOWN,
    });
    if (row.shown.length > 0) {
      return row;
    }
  }
  return { claimed, shown: [] };
}

/**
 * What's on: each channel shows the first of its picks no row above shows
 * (nor a channel before it), so it stays on the remote; it steps aside
 * only when a row above shows every one. Its spare picks stay behind.
 */
function channelsRow(
  claimed: Claimed,
  channels: ReadonlyArray<WhatsOnChannel>,
): Claim<ReadonlyArray<WhatsOnChannel>> {
  const shown: WhatsOnChannel[] = [];
  let soFar = claimed;
  for (const channel of channels) {
    const pick = claimRow(soFar, [channel.series, ...(channel.others ?? [])], {
      idsOf: ownId,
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

function toyRow(
  toy: Toy,
  claimed: Claimed,
  rules: Rules,
  ownPaths: ReadonlyArray<ConnectedPath>,
): Claim<Toy | null> {
  const unlessEmpty = <T>(row: Claim<ReadonlyArray<T>>, made: () => Toy) => ({
    claimed: row.claimed,
    shown: row.shown.length > 0 ? made() : null,
  });
  switch (toy.kind) {
    case 'whats-on': {
      const row = channelsRow(claimed, toy.channels);
      return unlessEmpty(row, () => ({ ...toy, channels: row.shown }));
    }
    case 'where-set': {
      const row = claimRow(claimed, toy.places, { idsOf: seriesId });
      const featured = row.shown.some((place) => place.slug === toy.featured)
        ? toy.featured
        : (row.shown[0]?.slug ?? toy.featured);
      return unlessEmpty(row, () => ({ ...toy, featured, places: row.shown }));
    }
    case 'versus': {
      const row = claimRow(claimed, toy.pairs, {
        idsOf: ({ left, right }) => [left.id, right.id],
        leaveOut: rules.unseen,
      });
      return unlessEmpty(row, () => ({ ...toy, pairs: row.shown }));
    }
    case 'connected-by': {
      const row = pathsRow([ownPaths, toy.paths], claimed, rules);
      return unlessEmpty(row, () => ({ ...toy, paths: row.shown }));
    }
  }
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
        ...walls.flatMap(({ picks }) => picks.flatMap(seriesId)),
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

type PersonalRows = Readonly<{
  becauseYouWatched: Promise<BecauseYouWatched | null>;
  ifYouLiked: Promise<BecauseYouWatched | null>;
  moreGenre: Promise<MoreGenre | null>;
}>;

/**
 * The viewer's own rows in page order below what `above` claims: Because
 * you watched, If you liked X (in the toy's slot, on its days), More genre
 */
function personalRows(
  viewer: ViewerSources,
  above: Promise<Claimed>,
  ifYouLiked: Promise<BecauseYouWatched | null> | null,
): PersonalRows {
  const chain = claimChain(above);
  return {
    becauseYouWatched: chain.row(viewer.becauseYouWatched, (data, c) =>
      picksRow(data, c, ROW_LIMIT),
    ),
    ifYouLiked: ifYouLiked
      ? chain.row(ifYouLiked, (data, c) =>
          picksRow(data, c, IF_YOU_LIKED_SHOWN),
        )
      : NONE,
    moreGenre: chain.row(
      viewer.moreGenre,
      (data, c): Claim<MoreGenre | null> => {
        const row = claimRow(c, data.items, { idsOf: ownId, limit: ROW_LIMIT });
        return {
          claimed: row.claimed,
          shown: row.shown.length > 0 ? { ...data, items: row.shown } : null,
        };
      },
    ),
  };
}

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
          { exempt: true, idsOf: ownId },
        ),
      );
    }
  }
  const topPicks = chain.row(withRules(shared.topPicks), ([read, rules], c) =>
    showsRow({ leaveOut: rules.page, limit: ROW_LIMIT })(read, c),
  );
  const pick = chain.row(withRules(shared.pick), ([read, rules], c) =>
    showsRow({ leaveOut: rules.pick, limit: PICK_DEAL })(read, c),
  );
  const hiddenGems = chain.row(
    withRules(shared.hiddenGems),
    ([read, rules], c) =>
      showsRow({ leaveOut: rules.page, limit: ROW_LIMIT })(read, c),
  );
  const feature = chain.row(
    Promise.all([shared.feature, shared.premieres]),
    ([read, premieres], c) =>
      unless(read, c, (value) =>
        value
          ? featureRow(value, isUnavailable(premieres) ? [] : premieres, c)
          : { claimed: c, shown: null },
      ),
  );
  const newThisWeek = chain.row(shared.newThisWeek, (read, c) =>
    unless(read, c, (items) => {
      const row = claimRow(c, items, { idsOf: seriesId, min: MIN_POSTERS });
      return { ...row, shown: leadFirst(row.shown) };
    }),
  );
  const premieres = chain.row(shared.premieres, (read, c) =>
    unless(read, c, (items) =>
      claimRow(c, items, {
        idsOf: seriesId,
        limit: ROW_LIMIT,
        min: MIN_POSTERS,
      }),
    ),
  );
  // the viewer's rows are also planned from here (`planPersonal`)
  const aboveToy = chain.claimed();
  const sharedToy = chain.row(
    withRules(
      Promise.all([shared.toy, viewer?.ownPaths.catch(() => []) ?? []]),
    ),
    ([[read, ownPaths], rules], c) =>
      unless(
        read,
        c,
        (value): Claim<Toy | null> =>
          value
            ? toyRow(value, c, rules, ownPaths)
            : { claimed: c, shown: null },
      ),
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
  const personal = viewer
    ? planPersonal(
        viewer,
        Promise.all([aboveToy, everyones.catch(() => null)]).then(
          ([claimed, wall]) =>
            wall ? withWalls(claimed, wall.walls) : claimed,
        ),
        chain.claimed(),
      )
    : { becauseYouWatched: NONE, ifYouLiked: NONE, moreGenre: NONE };

  return {
    becauseYouWatched: personal.becauseYouWatched,
    bingeWall,
    feature,
    hiddenGems,
    moreGenre: personal.moreGenre,
    newThisWeek,
    pick,
    premieres,
    spotlight,
    topPicks,
    toy: Promise.all([personal.ifYouLiked, sharedToy]).then(
      ([mine, read]): ToySlotRow | null | Unavailable => {
        if (mine) {
          return { data: mine, kind: 'if-you-liked' };
        }
        return isUnavailable(read) || !read ? read : { kind: 'toy', toy: read };
      },
    ),
  };
}

/**
 * The viewer's own rows. They give way to every shared row, below them
 * too, so no shared row ever waits for a personal read. On an If you liked
 * day the toy is on screen only when If you liked has nothing left to draw
 * without it, and a toy drawn nowhere claims nothing: the rows are planned
 * from above the toy and from below it, and follow the slot.
 */
function planPersonal(
  viewer: ViewerSources,
  aboveToy: Promise<Claimed>,
  belowToy: Promise<Claimed>,
): PersonalRows {
  const withToy = personalRows(viewer, belowToy, null);
  const withoutToy =
    viewer.ifYouLiked && personalRows(viewer, aboveToy, viewer.ifYouLiked);
  const inTime = viewer.inTime ?? ((plan) => plan);
  // what the slot draws for If you liked: null gives it to the toy
  const liked =
    viewer.ifYouLiked && withoutToy
      ? inTime(
          unlessEmpty(
            // its failure gives the slot back to the toy
            viewer.ifYouLiked.catch(() => null),
            (data) => !data?.source || data.items.length === 0,
            withoutToy.ifYouLiked,
          ).catch(() => null),
          null,
        )
      : NONE;
  const followSlot = <T>(row: (rows: PersonalRows) => Promise<T>) => {
    const planned = liked.then((mine) =>
      row(mine && withoutToy ? withoutToy : withToy),
    );
    // a row nobody draws (its own read had nothing) must not fail the request
    planned.catch(() => undefined);
    return planned;
  };
  return {
    becauseYouWatched: unlessEmpty(
      viewer.becauseYouWatched,
      (data) => !data.source || data.items.length === 0,
      followSlot((rows) => rows.becauseYouWatched),
    ),
    ifYouLiked: liked,
    moreGenre: unlessEmpty(
      viewer.moreGenre,
      (data) => !data.genre || data.items.length === 0,
      followSlot((rows) => rows.moreGenre),
    ),
  };
}
