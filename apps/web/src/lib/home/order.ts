import type {
  BecauseYouWatched,
  BingeWall,
  ComingUpItem,
  MoreGenre,
  NewRelease,
  Premiere,
  StillsPick,
  TvSeries,
  UpNextItem,
} from '@tvseri.es/schemas';
import type { UpNextArt } from '@/components/up-next/UpNextItemCard';
import { UNAVAILABLE, type Unavailable } from '@/lib/cache/unavailable';

import type { HomeRows } from './rows';

/** Continue watching's data: the viewer's Up next and its first two shows' art */
export type ContinueWatchingData = Readonly<{
  first: UpNextArt | null;
  /** the second show's, for when the first leaves after a mark */
  second: UpNextArt | null;
  items: ReadonlyArray<UpNextItem>;
  /** Every show in the viewer's Up next, not only the ones drawn */
  count: number;
}>;

/**
 * Home's slots in page order: the one place that order lives. `HomeView`
 * draws them, each a section id, and `resolveHome` lists what fills them.
 * Static and the same for everyone, so the shell prerenders; what fills a
 * slot streams into it. The picker and What to binge are pauses between the
 * rows that scroll sideways: each stands between two of them, signed in and
 * signed out. The page ends on More {genre} signed in, on the stills signed
 * out. The planner claims in its own order (`rows.ts`).
 */
export const HOME_SLOTS = [
  'spotlight',
  'continue-watching',
  'this-week',
  'top-picks',
  'pick-one',
  'new-this-week',
  'because-you-watched',
  'binge-wall',
  'premieres',
  'stills',
  'more-genre',
] as const;

export type HomeSlot = (typeof HOME_SLOTS)[number];

type Shows = ReadonlyArray<TvSeries>;

/** What each slot draws */
type SlotData = {
  spotlight: Shows;
  'continue-watching': ContinueWatchingData;
  'this-week': ReadonlyArray<ComingUpItem>;
  'top-picks': Shows;
  'pick-one': Shows;
  /** The walls to draw, shortest first, each with its three or four picks */
  'binge-wall': ReadonlyArray<BingeWall>;
  'because-you-watched': BecauseYouWatched;
  'new-this-week': ReadonlyArray<NewRelease>;
  premieres: ReadonlyArray<Premiere>;
  stills: StillsPick;
  'more-genre': MoreGenre;
};

export type HomeSection = {
  [K in HomeSlot]: Readonly<{ data: SlotData[K] | Unavailable; kind: K }>;
}[HomeSlot];

/** The viewer's own slots, which the planner doesn't plan (signed in only) */
type PersonalSlots = Readonly<{
  /** null: an empty Up next */
  continueWatching: Promise<ContinueWatchingData | null>;
  thisWeek: Promise<ReadonlyArray<ComingUpItem>>;
}>;

type Drawn<K extends HomeSlot> = SlotData[K] | Unavailable | null;

/** A read that throws is its section's failed state, as the page's error card */
const settled = <T>(read: Promise<T>): Promise<T | Unavailable> =>
  read.catch(() => UNAVAILABLE);

/** Nothing to draw: the page draws no section there */
const isEmpty = (data: unknown) =>
  data === null || (Array.isArray(data) && data.length === 0);

const section = <K extends HomeSlot>(
  kind: K,
  data: Drawn<K>,
): HomeSection | null =>
  isEmpty(data) ? null : ({ data, kind } as Extract<HomeSection, { kind: K }>);

const own =
  <K extends HomeSlot>(kind: K, row: (plan: HomeRows) => Promise<Drawn<K>>) =>
  async (plan: HomeRows) =>
    section(kind, await settled(row(plan)));

const SLOT: Readonly<
  Record<
    HomeSlot,
    (
      plan: HomeRows,
      personal: PersonalSlots | undefined,
    ) => Promise<HomeSection | null>
  >
> = {
  'because-you-watched': own(
    'because-you-watched',
    (plan) => plan.becauseYouWatched,
  ),
  'binge-wall': own('binge-wall', (plan) => plan.bingeWall),
  'continue-watching': async (_, personal) =>
    personal
      ? section('continue-watching', await settled(personal.continueWatching))
      : null,
  'more-genre': own('more-genre', (plan) => plan.moreGenre),
  'new-this-week': own('new-this-week', (plan) => plan.newThisWeek),
  'pick-one': own('pick-one', (plan) => plan.pick),
  premieres: own('premieres', (plan) => plan.premieres),
  spotlight: own('spotlight', (plan) => plan.spotlight),
  stills: own('stills', (plan) => plan.stills),
  'this-week': async (_, personal) =>
    personal ? section('this-week', await settled(personal.thisWeek)) : null,
  'top-picks': own('top-picks', (plan) => plan.topPicks),
};

/**
 * Home as a list for a client that isn't the web page: the planned rows
 * (`planHome`) and the viewer's own slots, awaited, in page order, each
 * naming its slot (`kind`). A slot with nothing to draw is left
 * out, as the page leaves it out; a failed one stays, as its failed state.
 * Without `personal` (signed out) the viewer's slots are left out.
 */
export async function resolveHome(
  plan: HomeRows,
  personal?: PersonalSlots,
): Promise<ReadonlyArray<HomeSection>> {
  const sections = await Promise.all(
    HOME_SLOTS.map((slot) => SLOT[slot](plan, personal)),
  );
  return sections.filter((each) => each !== null);
}
