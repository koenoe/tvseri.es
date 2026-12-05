import type { Metadata } from 'next';
import { Suspense } from 'react';

import { genreNameBySlug } from '../../_discover/data/genreNames';
import { NOT_FOUND_METADATA } from '../../_discover/landing/notFoundMetadata';
import { everyLanding } from '../../_discover/landing/staticParams';
import GenreLanding, { GenreLandingShell } from '../_components/GenreLanding';
import { genreLine } from '../_data/genreLines';

/** Every genre prerendered (`everyLanding`) */
export const generateStaticParams = () => everyLanding('genre');

export async function generateMetadata({
  params,
}: PageProps<'/genre/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const name = genreNameBySlug(slug);
  return name
    ? { description: genreLine(slug), title: `${name} series` }
    : NOT_FOUND_METADATA;
}

/**
 * Prerendered per slug; before the slug is known, a shell with no colour of its
 * own and every section's place.
 */
export default function Page({ params }: PageProps<'/genre/[slug]'>) {
  return (
    <Suspense fallback={<GenreLandingShell />}>
      <GenreLanding params={params} />
    </Suspense>
  );
}
