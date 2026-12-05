import type { Metadata } from 'next';
import { Suspense } from 'react';
import { countryNames } from '../../_discover/data/countryNames';
import { NOT_FOUND_METADATA } from '../../_discover/landing/notFoundMetadata';
import CountryLanding, {
  CountryLandingShell,
  isCountrySlug,
} from '../_components/CountryLanding';

/**
 * No `generateStaticParams`: each country renders per request from cached
 * loaders. All 249 would make the build read TMDB for pages few visit, and
 * one seed made every other country's prefetch the route's fallback shell,
 * which Next re-requests every 2s (`everyLanding`).
 */

export async function generateMetadata({
  params,
}: PageProps<'/country/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  if (!isCountrySlug(slug)) {
    return NOT_FOUND_METADATA;
  }
  const { name } = countryNames(slug);
  return {
    description: `Series from ${name}: where to start, who makes them and what’s new.`,
    title: name,
  };
}

export default function Page({ params }: PageProps<'/country/[slug]'>) {
  return (
    <Suspense fallback={<CountryLandingShell />}>
      <CountryLanding params={params} />
    </Suspense>
  );
}
