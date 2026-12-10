import { Suspense } from 'react';
import { LANDING_CRUMB } from '@/lib/discover/landingCopy';
import { themeLook } from '@/lib/discover/theme/look';
import {
  LandingCrumb,
  LandingHeroSkeleton,
  LandingPage,
  LandingShell,
} from '../../_discover/landing';
import ThemeHero from './ThemeHero';
import ThemeSections, { ThemeSectionsSkeleton } from './ThemeSections';
import { themeForSlug } from './themeSlug';

type Props = Readonly<{ params: Promise<{ slug: string }> }>;

/** "Discover › Themes": static, so it is in the cached shell */
const CRUMB = <LandingCrumb {...LANDING_CRUMB.theme} />;

const heroSkeleton = (
  <LandingHeroSkeleton aside chipsHeading crumb={CRUMB} line={false} />
);

/** The page before the slug is known */
export function ThemeLandingShell() {
  return (
    <LandingShell>
      {heroSkeleton}
      <ThemeSectionsSkeleton />
    </LandingShell>
  );
}

/**
 * On the theme's own ground, from its Start here show (`themeLook`),
 * streamed in with it.
 */
export default async function ThemeLanding({ params }: Props) {
  const { slug } = await params;
  // `notFound()` for a slug that isn't a theme landing
  themeForSlug(slug);
  const look = await themeLook(slug);
  return (
    <LandingPage ground={look.ground}>
      <Suspense fallback={heroSkeleton}>
        <ThemeHero params={params} />
      </Suspense>
      <Suspense fallback={<ThemeSectionsSkeleton />}>
        <ThemeSections params={params} />
      </Suspense>
    </LandingPage>
  );
}
