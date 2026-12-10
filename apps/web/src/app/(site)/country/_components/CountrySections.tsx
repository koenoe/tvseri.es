import { Suspense } from 'react';

import { calendarGlyph } from '@/components/ui/icon/glyphs';
import GuardedSection from '@/components/ui/row/GuardedSection';
import RowError from '@/components/ui/row/RowError';
import RowSkeleton from '@/components/ui/row/RowSkeleton';
import { isUnavailable } from '@/lib/cache/unavailable';
import {
  COUNTRY_COPY,
  COUNTRY_FRESH_SHELL,
  countryTitles,
  newFrom,
} from '@/lib/discover/country/countryCopy';
import { secondRow } from '@/lib/discover/country/madeFor';
import { countryRowLoaders } from '@/lib/discover/country/rows';
import type { CountryNames } from '@/lib/discover/countryNames';
import { getLandingFacts } from '@/lib/discover/data/facts';
import { getWhereToStart } from '@/lib/discover/data/whereToStart';
import { fillStartSlots } from '@/lib/discover/landing/startSlots';
import { START_TITLE } from '@/lib/discover/landingCopy';
import {
  END_LINE,
  LandingEndCard,
  LandingRow,
  LandingRowSlot,
  LandingSections,
  WhereToStart,
  WhereToStartSkeleton,
} from '../../_discover/landing';
import { SwitchGhost } from '../../_discover/landing/skeletons';

/** Rows of `countryRowLoaders` (0 is Where to start's picks) */
const ROW = { fresh: 2, second: 1 } as const;

async function CountryStart({ code }: Readonly<{ code: string }>) {
  const picks = await getWhereToStart('country', code);
  if (isUnavailable(picks)) {
    return <WhereToStartSkeleton look="failed" />;
  }
  const slots = fillStartSlots(picks, new Set());
  return (
    <WhereToStart
      id="country-start"
      kickers={COUNTRY_COPY.startKickers}
      picks={slots}
      second="network"
    />
  );
}

/**
 * "Made for" with the broadcaster switch (or "Best from" when fewer than 3
 * networks qualify), then "New from" (the last 3 years, minus the open tab).
 */
async function CountryRows({
  names,
  slug,
}: Readonly<{ names: CountryNames; slug: string }>) {
  const facts = await getLandingFacts('country', slug);
  const titles = countryTitles(names);
  const freshTitle = titles.fresh;
  if (isUnavailable(facts)) {
    return (
      <>
        <RowError
          id="country-made-for"
          state="unavailable"
          title={COUNTRY_COPY.madeFor}
        />
        <RowError id="country-new" state="unavailable" title={freshTitle} />
      </>
    );
  }
  if (facts?.type !== 'country') {
    return null;
  }
  const second = secondRow(facts.madeFor);
  const loaders = countryRowLoaders(names.code, second);
  const bestTitle = titles.best;
  const freshPhoneTitle = titles.freshPhone;
  return (
    <>
      {second.kind === 'made-for' ? (
        <LandingRowSlot
          id="country-made-for"
          switcher
          title={COUNTRY_COPY.madeFor}
        >
          <LandingRow
            id="country-made-for"
            index={ROW.second}
            loaders={loaders}
            switchLabel={COUNTRY_COPY.madeForSwitch}
            tabs={second.tabs}
            title={COUNTRY_COPY.madeFor}
          />
        </LandingRowSlot>
      ) : (
        <LandingRowSlot id="country-best" title={bestTitle}>
          <LandingRow
            id="country-best"
            index={ROW.second}
            loaders={loaders}
            title={bestTitle}
          />
        </LandingRowSlot>
      )}
      <LandingRowSlot id="country-new" title={freshTitle}>
        <LandingRow
          id="country-new"
          index={ROW.fresh}
          loaders={loaders}
          phoneTitle={freshPhoneTitle}
          subtitle={COUNTRY_COPY.freshSubtitle}
          subtitleGlyph={calendarGlyph}
          title={freshTitle}
        />
      </LandingRowSlot>
    </>
  );
}

/**
 * The rows' place until the facts say whether there is a broadcaster
 * switch. Without the name (the page's shell) the title that carries it is
 * a bar.
 */
function CountryRowsSkeleton({ name }: Readonly<{ name?: string }>) {
  const freshTitle = name ? newFrom(name) : COUNTRY_FRESH_SHELL;
  const nameGhost = !name;
  return (
    <>
      <RowSkeleton
        id="country-made-for"
        look="landing"
        switcher={<SwitchGhost />}
        title={COUNTRY_COPY.madeFor}
      />
      <RowSkeleton
        id="country-new"
        look="landing"
        title={freshTitle}
        titleGhost={nameGhost}
      />
    </>
  );
}

/** The whole body before the slug is known (the shell of a country nobody has visited) */
export function CountrySectionsSkeleton() {
  return (
    <LandingSections placeholder start="loose">
      <WhereToStartSkeleton title={START_TITLE} />
      <CountryRowsSkeleton />
      <LandingEndCard line={END_LINE.country} title="" titleGhost />
    </LandingSections>
  );
}

/**
 * Each block streams and fails on its own; titles and the end card are static.
 */
export default function CountrySections({
  names,
  slug,
}: Readonly<{ names: CountryNames; slug: string }>) {
  const titles = countryTitles(names);
  const endPhoneTitle = titles.endPhone;
  const endTitle = titles.end;
  return (
    <LandingSections start="loose">
      <GuardedSection
        fallback={<WhereToStartSkeleton />}
        id="country-start"
        title={START_TITLE}
      >
        <CountryStart code={names.code} />
      </GuardedSection>
      <Suspense fallback={<CountryRowsSkeleton name={names.name} />}>
        <CountryRows names={names} slug={slug} />
      </Suspense>
      <LandingEndCard
        line={END_LINE.country}
        phoneTitle={endPhoneTitle}
        title={endTitle}
      />
    </LandingSections>
  );
}
