import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { languageLook } from '@/lib/discover/language/look';
import { languageName } from '@/lib/discover/languageName';
import { LandingPage, LandingShell } from '../../../_discover/landing';
import {
  LanguageHeading,
  LanguageHeadingSkeleton,
  LanguageHeroFrame,
} from './LanguageHero';
import LanguageSections, { LanguageSectionsSkeleton } from './LanguageSections';

type Props = Readonly<{ params: Promise<{ slug: string }> }>;

/** The page before the slug is known */
export function LanguageLandingShell() {
  return (
    <LandingShell>
      <LanguageHeroFrame>
        <LanguageHeadingSkeleton />
      </LanguageHeroFrame>
      <LanguageSectionsSkeleton />
    </LandingShell>
  );
}

/**
 * On the language's own ground, from its most-rated show (Start here's first,
 * the same cached list), streamed in with it.
 */
export default async function LanguageLanding({ params }: Props) {
  const { slug } = await params;
  if (!languageName(slug)) {
    notFound();
  }
  const look = await languageLook(slug);
  return (
    <LandingPage ground={look.ground}>
      <LanguageHeroFrame>
        <Suspense fallback={<LanguageHeadingSkeleton />}>
          <LanguageHeading params={params} />
        </Suspense>
      </LanguageHeroFrame>
      <Suspense fallback={<LanguageSectionsSkeleton />}>
        <LanguageSections params={params} />
      </Suspense>
    </LandingPage>
  );
}
