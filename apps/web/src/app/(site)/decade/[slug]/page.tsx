import type { Metadata } from 'next';
import { Suspense } from 'react';
import { decadeOf } from '@/lib/discover/decade/loaders';
import { NOT_FOUND_METADATA } from '../../_discover/landing/notFoundMetadata';
import { everyLanding } from '../../_discover/landing/staticParams';
import DecadeLanding, { DecadeLandingShell } from './_components/DecadeLanding';

type Props = Readonly<{ params: Promise<{ slug: string }> }>;

/** Every decade prerendered (`everyLanding`) */
export const generateStaticParams = () => everyLanding('decade');

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const decade = decadeOf(slug);
  return decade
    ? {
        description: `The ${decade.label} on TV, sized by how many people rated each series, and the well-rated series most people missed.`,
        title: `The ${decade.label}`,
      }
    : NOT_FOUND_METADATA;
}

/**
 * The frame and crumb are the cached shell; the slug's parts stream in from
 * cached loaders.
 */
export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<DecadeLandingShell />}>
      <DecadeLanding params={params} />
    </Suspense>
  );
}
