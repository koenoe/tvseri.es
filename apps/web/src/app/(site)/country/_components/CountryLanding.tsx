import { notFound } from 'next/navigation';

import { countryGround, isCountrySlug } from '@/lib/discover/country/look';
import { countryNames } from '@/lib/discover/countryNames';
import { LandingPage, LandingShell } from '../../_discover/landing';
import CountryDotMap from './CountryDotMap';
import CountryHero, { CountryHeroSkeleton } from './CountryHero';
import CountrySections, { CountrySectionsSkeleton } from './CountrySections';

/** The page before the slug is known: no colour of its own (`LandingShell`), the crumb, the rows' place */
export function CountryLandingShell() {
  return (
    <LandingShell>
      <CountryHeroSkeleton />
      <CountrySectionsSkeleton />
    </LandingShell>
  );
}

export default async function CountryLanding({
  params,
}: Readonly<{ params: Promise<{ slug: string }> }>) {
  const { slug } = await params;
  if (!isCountrySlug(slug)) {
    notFound();
  }
  const names = countryNames(slug);
  const ground = await countryGround(slug);
  return (
    <LandingPage ground={ground}>
      {/* clipped at the window's sides: the 1440 map never widens the page */}
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 overflow-x-clip">
        <CountryDotMap
          className="absolute top-0 left-1/2 -ml-[720px] max-md:hidden"
          code={slug}
          variant="desktop"
        />
        <CountryDotMap
          className="absolute -top-[95px] left-0 md:hidden"
          code={slug}
          variant="phone"
        />
      </div>
      <CountryHero names={names} slug={slug} />
      <CountrySections names={names} slug={slug} />
    </LandingPage>
  );
}
