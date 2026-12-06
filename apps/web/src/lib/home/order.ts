import type {
  BecauseYouWatched,
  ComingUpItem,
  Feature,
  GetStartedStatus,
  MoreGenre,
  NewRelease,
  Premiere,
  Toy,
  TvSeries,
  UpNextItem,
} from '@tvseri.es/schemas';
import type { UpNextArt } from '@/components/up-next/UpNextItemCard';
import {
  isUnavailable,
  UNAVAILABLE,
  type Unavailable,
} from '@/lib/cache/unavailable';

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
 * slot streams into it. The planner claims in its own order (`rows.ts`):
 * Because you watched sits above Hidden gems here but gives way to it.
 */
export const HOME_SLOTS = [
  'spotlight',
  'continue-watching',
  'this-week',
  'top-picks',
  'pick-one',
  'because-you-watched',
  'hidden-gems',
  'feature',
  'new-this-week',
  'premieres',
  'toy',
  'more-genre',
] as const;

export type HomeSlot = (typeof HOME_SLOTS)[number];

type Shows = ReadonlyArray<TvSeries>;

/**
 * What can fill a slot, with its data. A slot draws its own kind, except
 * Continue watching's (Get started for a new viewer) and the toy's (If you
 * liked X, signed in on its days). The feature and the toy carry their own
 * `kind` in their data.
 */
type SectionData = {
  spotlight: Shows;
  'continue-watching': ContinueWatchingData;
  'get-started': GetStartedStatus;
  'this-week': ReadonlyArray<ComingUpItem>;
  'top-picks': Shows;
  'pick-one': Shows;
  'because-you-watched': BecauseYouWatched;
  'hidden-gems': Shows;
  feature: Feature;
  'new-this-week': ReadonlyArray<NewRelease>;
  premieres: ReadonlyArray<Premiere>;
  toy: Toy;
  'if-you-liked': BecauseYouWatched;
  'more-genre': MoreGenre;
};

export type HomeSectionKind = keyof SectionData;

export type HomeSection = {
  [K in HomeSectionKind]: Readonly<{
    data: SectionData[K] | Unavailable;
    kind: K;
    slot: HomeSlot;
  }>;
}[HomeSectionKind];

/** The viewer's own slots, which the planner doesn't plan (signed in only) */
type PersonalSlots = Readonly<{
  /** null: not a new viewer, or done with it */
  getStarted: Promise<GetStartedStatus | null>;
  /** null: an empty Up next */
  continueWatching: Promise<ContinueWatchingData | null>;
  thisWeek: Promise<ReadonlyArray<ComingUpItem>>;
}>;

type Drawn<K extends HomeSectionKind> = SectionData[K] | Unavailable | null;

/** A read that throws is its section's failed state, as the page's error card */
const settled = <T>(read: Promise<T>): Promise<T | Unavailable> =>
  read.catch(() => UNAVAILABLE);

/** Nothing to draw: the page draws no section there */
const isEmpty = (data: unknown) =>
  data === null || (Array.isArray(data) && data.length === 0);

const section = <K extends HomeSectionKind>(
  slot: HomeSlot,
  kind: K,
  data: Drawn<K>,
): HomeSection | null =>
  isEmpty(data)
    ? null
    : ({ data, kind, slot } as Extract<HomeSection, { kind: K }>);

const own =
  <K extends HomeSectionKind & HomeSlot>(
    kind: K,
    row: (plan: HomeRows) => Promise<Drawn<K>>,
  ) =>
  async (plan: HomeRows) =>
    section(kind, kind, await settled(row(plan)));

/** Get started takes the slot from Continue watching; its failure is the slot's */
async function continueSlot(
  personal: PersonalSlots,
): Promise<HomeSection | null> {
  const slot = 'continue-watching';
  // Get started may win the slot; Up next's failure is then nobody's
  const upNext = settled(personal.continueWatching);
  const status = await settled(personal.getStarted);
  if (isUnavailable(status)) {
    return section(slot, 'continue-watching', status);
  }
  return status
    ? section(slot, 'get-started', status)
    : section(slot, 'continue-watching', await upNext);
}

async function toySlot(plan: HomeRows): Promise<HomeSection | null> {
  const row = await settled(plan.toy);
  if (!row || isUnavailable(row)) {
    return section('toy', 'toy', row);
  }
  return row.kind === 'if-you-liked'
    ? section('toy', 'if-you-liked', row.data)
    : section('toy', 'toy', row.toy);
}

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
  'continue-watching': (_, personal) =>
    personal ? continueSlot(personal) : Promise.resolve(null),
  feature: own('feature', (plan) => plan.feature),
  'hidden-gems': own('hidden-gems', (plan) => plan.hiddenGems),
  'more-genre': own('more-genre', (plan) => plan.moreGenre),
  'new-this-week': own('new-this-week', (plan) => plan.newThisWeek),
  'pick-one': own('pick-one', (plan) => plan.pick),
  premieres: own('premieres', (plan) => plan.premieres),
  spotlight: own('spotlight', (plan) => plan.spotlight),
  'this-week': async (_, personal) =>
    personal
      ? section('this-week', 'this-week', await settled(personal.thisWeek))
      : null,
  'top-picks': own('top-picks', (plan) => plan.topPicks),
  toy: toySlot,
};

/**
 * Home as a list for a client that isn't the web page: the planned rows
 * (`planHome`) and the viewer's own slots, awaited, in page order, each
 * naming the kind that fills its slot. A slot with nothing to draw is left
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
