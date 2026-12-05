import { networkBySlug } from '@tvseri.es/constants';
import type { Metadata } from 'next';
import { Suspense } from 'react';

import { NOT_FOUND_METADATA } from '../../_discover/landing/notFoundMetadata';
import { everyLanding } from '../../_discover/landing/staticParams';
import NetworkLanding, {
  NetworkLandingShell,
} from '../_components/NetworkLanding';

/** Every network prerendered (`everyLanding`) */
export const generateStaticParams = () => everyLanding('network');

export async function generateMetadata({
  params,
}: PageProps<'/network/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const network = networkBySlug(slug);
  return network
    ? { description: network.description, title: network.name }
    : NOT_FOUND_METADATA;
}

export default function Page({ params }: PageProps<'/network/[slug]'>) {
  return (
    <Suspense fallback={<NetworkLandingShell />}>
      <NetworkLanding params={params} />
    </Suspense>
  );
}
