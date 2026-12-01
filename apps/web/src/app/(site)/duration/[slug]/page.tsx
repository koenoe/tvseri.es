import { DURATION_BUCKETS } from '@tvseri.es/schemas';
import type { Metadata } from 'next';
import { Suspense } from 'react';

import { NOT_FOUND_METADATA } from '../../_discover/landing/notFoundMetadata';
import DurationLanding, {
  DurationLandingShell,
  durationEntryOf,
} from './_components/DurationLanding';

type Props = Readonly<{ params: Promise<{ slug: string }> }>;

/** Five lengths: every one prerendered */
export const generateStaticParams = () =>
  DURATION_BUCKETS.map((slug) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const entry = durationEntryOf(slug);
  return entry
    ? { description: entry.about, title: `${entry.name}: series by length` }
    : NOT_FOUND_METADATA;
}

/**
 * `/duration/{length}`: one of Discover's Duration doors, its list of the
 * series that fit (most watched first, from the same daily list as the
 * hub's tile). The frame and crumb are the cached shell; the list and its
 * count stream in from cached loaders.
 */
export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<DurationLandingShell />}>
      <DurationLanding params={params} />
    </Suspense>
  );
}
