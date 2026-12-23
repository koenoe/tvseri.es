import type { ReactNode } from 'react';
import { variantBurstGlyph } from '@/components/ui/icon/glyphs';
import RowError, { SectionError } from '@/components/ui/row/RowError';
import { isUnavailable } from '@/lib/cache/unavailable';
import { HOME_SUBTITLE, HOME_TITLE, topPicksTitle } from '@/lib/home/homeCopy';
import { getSpotlight } from '@/lib/home/loaders';
import BingeWallView from './binge-wall/BingeWallView';
import { getHomeControlStates } from './data/controlStates';
import Feature from './feature/Feature';
import NewThisWeekRow from './new-this-week/NewThisWeekRow';
import PickOneForMe from './pick/PickOneForMe';
import PremieresRow from './premieres/PremieresRow';
import PosterRow from './rows/PosterRow';
import SharedRow, { copyId, type RowViewProps } from './SharedRow';
import Spotlight from './spotlight/Spotlight';
import IfYouLiked from './toy/IfYouLiked';
import Toy from './toy/Toy';

/**
 * The shared sections of home, each its own async server component so a failure
 * stays in its section (`GuardedSection` in `Slots`). An unavailable read
 * bakes the section's failed-row state (with Try again) under the `unavailable`
 * life (`lib/home/loaders.ts`): never a skeleton that waits forever. The sections with
 * marking controls hand them the page's one read of the viewer's states
 * (`getHomeControlStates`), unawaited: each control streams into its own
 * Suspense hole. A section fails over its `placeholder` (`SectionError`): the
 * very node `Slots` holds while it streams, so a read that times out after
 * 10 s moves nothing.
 */

/** A section and the page's placeholder for it, which its failure keeps */
type PlacedProps = Readonly<{ day: string; placeholder: ReactNode }>;

export const HIDDEN_GEMS_GLYPH = variantBurstGlyph;

export async function SpotlightSection({ day, placeholder }: PlacedProps) {
  const items = await getSpotlight();
  if (isUnavailable(items)) {
    return (
      <SectionError
        placeholder={placeholder}
        state="unavailable"
        title={HOME_TITLE.spotlight}
      />
    );
  }
  if (items.length === 0) {
    return null;
  }
  return <Spotlight day={day} items={items} />;
}

function TopPicksView({ copy, day, row }: RowViewProps<'topPicks'>) {
  const title = topPicksTitle(day);
  const id = copyId('top-picks', copy);
  return isUnavailable(row) ? (
    <RowError id={id} look="home" state="unavailable" title={title} />
  ) : (
    <PosterRow id={id} items={row} name="top-picks" title={title} />
  );
}

export const TopPicksSection = ({ day, placeholder }: PlacedProps) => (
  <SharedRow
    day={day}
    placeholder={placeholder}
    row="topPicks"
    view={TopPicksView}
  />
);

function PickOneView({ day, placeholder, row }: RowViewProps<'pick'>) {
  if (isUnavailable(row)) {
    return (
      <SectionError
        placeholder={placeholder}
        state="unavailable"
        title={HOME_TITLE['pick-one']}
      />
    );
  }
  if (row.length === 0) {
    return null;
  }
  const states = getHomeControlStates(day);
  return <PickOneForMe day={day} pool={row} states={states} />;
}

export const PickOneSection = ({ day, placeholder }: PlacedProps) => (
  <SharedRow
    day={day}
    placeholder={placeholder}
    row="pick"
    view={PickOneView}
  />
);

function HiddenGemsView({ copy, row }: RowViewProps<'hiddenGems'>) {
  const id = copyId('hidden-gems', copy);
  if (isUnavailable(row)) {
    return (
      <RowError
        id={id}
        look="home"
        state="unavailable"
        subtitle={HOME_SUBTITLE['hidden-gems']}
        subtitleGlyph={HIDDEN_GEMS_GLYPH}
        title={HOME_TITLE['hidden-gems']}
      />
    );
  }
  return (
    <PosterRow
      id={id}
      items={row}
      name="hidden-gems"
      subtitle={HOME_SUBTITLE['hidden-gems']}
      subtitleGlyph={HIDDEN_GEMS_GLYPH}
      title={HOME_TITLE['hidden-gems']}
    />
  );
}

export const HiddenGemsSection = ({ day, placeholder }: PlacedProps) => (
  <SharedRow
    day={day}
    placeholder={placeholder}
    row="hiddenGems"
    view={HiddenGemsView}
  />
);

function FeatureView({ placeholder, row }: RowViewProps<'feature'>) {
  if (isUnavailable(row)) {
    return (
      <SectionError
        placeholder={placeholder}
        state="unavailable"
        title={HOME_TITLE.feature}
      />
    );
  }
  return row ? <Feature feature={row} /> : null;
}

export const FeatureSection = ({ day, placeholder }: PlacedProps) => (
  <SharedRow
    day={day}
    placeholder={placeholder}
    row="feature"
    view={FeatureView}
  />
);

function NewThisWeekView({
  copy,
  placeholder,
  row,
}: RowViewProps<'newThisWeek'>) {
  if (isUnavailable(row)) {
    return (
      <SectionError
        placeholder={placeholder}
        state="unavailable"
        title={HOME_TITLE['new-this-week']}
      />
    );
  }
  // under three shows the row steps aside (`rows.ts`: MIN_POSTERS)
  return row.length > 0 ? <NewThisWeekRow copy={copy} items={row} /> : null;
}

export const NewThisWeekSection = ({ day, placeholder }: PlacedProps) => (
  <SharedRow
    day={day}
    placeholder={placeholder}
    row="newThisWeek"
    view={NewThisWeekView}
  />
);

function PremieresView({
  copy,
  day,
  placeholder,
  row,
}: RowViewProps<'premieres'>) {
  if (isUnavailable(row)) {
    return (
      <SectionError
        placeholder={placeholder}
        state="unavailable"
        title={HOME_TITLE.premieres}
      />
    );
  }
  // under three tickets the row steps aside (`rows.ts`: MIN_POSTERS)
  if (row.length === 0) {
    return null;
  }
  const states = getHomeControlStates(day);
  return <PremieresRow copy={copy} premieres={row} states={states} />;
}

export const PremieresSection = ({ day, placeholder }: PlacedProps) => (
  <SharedRow
    day={day}
    placeholder={placeholder}
    row="premieres"
    view={PremieresView}
  />
);

/** Signed in, their own picks first; under two walls it steps aside */
function BingeWallsView({ day, placeholder, row }: RowViewProps<'bingeWall'>) {
  return isUnavailable(row) ? (
    <SectionError
      placeholder={placeholder}
      state="unavailable"
      title={HOME_TITLE['binge-wall']}
    />
  ) : (
    <BingeWallView day={day} walls={row} />
  );
}

export const BingeWallSection = ({ day, placeholder }: PlacedProps) => (
  <SharedRow
    day={day}
    placeholder={placeholder}
    row="bingeWall"
    view={BingeWallsView}
  />
);

/** The toy of the day, or signed in on its days, If you liked X */
function ToyView({ placeholder, row }: RowViewProps<'toy'>) {
  if (isUnavailable(row)) {
    return (
      <SectionError
        placeholder={placeholder}
        state="unavailable"
        title={HOME_TITLE.toy}
      />
    );
  }
  if (!row) {
    return null;
  }
  return row.kind === 'if-you-liked' ? (
    <IfYouLiked data={row.data} />
  ) : (
    <Toy toy={row.toy} />
  );
}

export const ToySection = ({ day, placeholder }: PlacedProps) => (
  <SharedRow day={day} placeholder={placeholder} row="toy" view={ToyView} />
);
