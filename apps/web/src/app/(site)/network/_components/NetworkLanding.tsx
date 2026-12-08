import { networkBySlug } from '@tvseri.es/constants';
import { notFound } from 'next/navigation';

import { networkLook } from '@/lib/discover/network/look';

import { LandingPage, LandingShell } from '../../_discover/landing';
import NetworkHero from './NetworkHero';
import NetworkHeroSkeleton from './NetworkHeroSkeleton';
import NetworkSections, { NetworkSectionsSkeleton } from './NetworkSections';
import NetworkWash from './NetworkWash';

/** The page before the slug is known (the cached shell of every network) */
export function NetworkLandingShell() {
  return (
    <LandingShell>
      <NetworkHeroSkeleton />
      <NetworkSectionsSkeleton />
    </LandingShell>
  );
}

export default async function NetworkLanding({
  params,
}: Readonly<{ params: Promise<{ slug: string }> }>) {
  const { slug } = await params;
  const network = networkBySlug(slug);
  if (!network) {
    notFound();
  }
  const look = networkLook(network.slug);
  return (
    <LandingPage ground={look.ground}>
      <NetworkWash wash={look.wash} />
      <NetworkHero look={look} network={network} />
      <NetworkSections network={network} />
    </LandingPage>
  );
}
