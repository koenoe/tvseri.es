import type { ReactNode } from 'react';
import { variantBurstGlyph } from '@/components/ui/icon/glyphs';
import RowError, { SectionError } from '@/components/ui/row/RowError';
import { isUnavailable } from '@/lib/cache/unavailable';
import { getHomeControlStates } from './data/controlStates';
import { monthName } from './data/day';
import { getSpotlight } from './data/home';
import Feature from './feature/Feature';
import { PICK_TITLE } from './moments';
import { TITLE as NEW_THIS_WEEK_TITLE } from './new-this-week/layout';
import NewThisWeekRow from './new-this-week/NewThisWeekRow';
import PickOneForMe from './pick/PickOneForMe';
import PremieresRow, { PREMIERES_TITLE } from './premieres/PremieresRow';
import PosterRow from './rows/PosterRow';
import SharedRow, { copyId, type RowViewProps } from './SharedRow';
import Spotlight from './spotlight/Spotlight';
import IfYouLiked from './toy/IfYouLiked';
import Toy from './toy/Toy';

/**
 * The shared sections of home, each its own async server component so a
 * failure stays in its section (`GuardedSection` in `HomeView`). Their rows
 * are the signed-out page's plan (`getSharedRows`: no show twice on the
 * page), `use cache` content prerendered into the static shell (at build
 * time too); a signed-in viewer's own rows stream in over their placeholder
 * (`SharedRow`). An unavailable read bakes the section's failed-row state
 * (with Try again) under the `unavailable` life (`data/home.ts`): never a
 * skeleton that waits forever. The sections with marking controls hand them
 * the page's one read of the viewer's states (`getHomeControlStates`),
 * unawaited: each control streams into its own Suspense hole. A section
 * fails over its `placeholder` (`SectionError`): the very node `HomeView`
 * holds while it streams, so a read that times out after 10 s moves nothing.
 */

/** A section and the page's placeholder for it, which its failure keeps */
type PlacedProps = Readonly<{ day: string; placeholder: ReactNode }>;

export const HIDDEN_GEMS_TITLE = 'Hidden gems';
export const HIDDEN_GEMS_SUBTITLE = 'Loved by the few who found them';
export const HIDDEN_GEMS_GLYPH = variantBurstGlyph;

/** The titles the other sections fail under (their error card), as the page's fallbacks */
export const SECTION_TITLE = {
  feature: 'Today’s feature',
  spotlight: 'Trending this week',
  toy: 'Today’s toy',
} as const;

export const topPicksTitle = (day: string) => `Top Picks for ${monthName(day)}`;

export async function SpotlightSection({ day, placeholder }: PlacedProps) {
  const items = await getSpotlight();
  if (isUnavailable(items)) {
    return (
      <SectionError
        placeholder={placeholder}
        state="unavailable"
        title={SECTION_TITLE.spotlight}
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
        title={PICK_TITLE}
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
        subtitle={HIDDEN_GEMS_SUBTITLE}
        subtitleGlyph={HIDDEN_GEMS_GLYPH}
        title={HIDDEN_GEMS_TITLE}
      />
    );
  }
  return row.length > 0 ? (
    <PosterRow
      id={id}
      items={row}
      name="hidden-gems"
      subtitle={HIDDEN_GEMS_SUBTITLE}
      subtitleGlyph={HIDDEN_GEMS_GLYPH}
      title={HIDDEN_GEMS_TITLE}
    />
  ) : null;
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
        title={SECTION_TITLE.feature}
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
        title={NEW_THIS_WEEK_TITLE}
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
        title={PREMIERES_TITLE}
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

/** The toy of the day, or signed in on its days, If you liked X */
function ToyView({ placeholder, row }: RowViewProps<'toy'>) {
  if (isUnavailable(row)) {
    return (
      <SectionError
        placeholder={placeholder}
        state="unavailable"
        title={SECTION_TITLE.toy}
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
