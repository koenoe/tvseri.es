import type { Metadata } from 'next';
import { Suspense } from 'react';
import { languageName } from '../../_discover/data/languageName';
import { NOT_FOUND_METADATA } from '../../_discover/landing/notFoundMetadata';
import LanguageLanding, {
  LanguageLandingShell,
} from './_components/LanguageLanding';

type Props = Readonly<{ params: Promise<{ slug: string }> }>;

/**
 * No `generateStaticParams`: each language renders per request from cached
 * loaders. All 185 would make the build read TMDB for pages few visit, and
 * one seed made every other language's prefetch the route's fallback shell,
 * which Next re-requests every 2s (`everyLanding`).
 */

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const language = languageName(slug);
  return language
    ? {
        description: `Series in ${language.english}, with their titles as they were written: the most-rated to start with, then more.`,
        title: `${language.english} series`,
      }
    : NOT_FOUND_METADATA;
}

/**
 * The frame and crumb are the cached shell; the slug's parts stream in from
 * cached loaders.
 */
export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<LanguageLandingShell />}>
      <LanguageLanding params={params} />
    </Suspense>
  );
}
