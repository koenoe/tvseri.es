import type { Metadata } from 'next';
import { Suspense } from 'react';
import { isCountrySlug } from '@/lib/discover/country/look';
import { countryNames } from '@/lib/discover/countryNames';
import { NOT_FOUND_METADATA } from '../../_discover/landing/notFoundMetadata';
import CountryLanding, {
  CountryLandingShell,
} from '../_components/CountryLanding';

// No `generateStaticParams`: each slug renders per request into the route's
// shell, from cached loaders (why none: `everyLanding`)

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
