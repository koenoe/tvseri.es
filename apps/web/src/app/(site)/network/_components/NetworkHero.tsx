import { Suspense } from 'react';
import PageName from '@/components/header/PageName';
import {
  calendarGlyph,
  globeGlyph,
  seasonGlyph,
} from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import { GHOST_FILL, GHOST_LOOK } from '@/components/ui/row/RowGhosts';
import { isUnavailable } from '@/lib/cache/unavailable';
import cn from '@/lib/cn';
import { getLandingFacts } from '@/lib/discover/data/facts';
import { getNetworkDetails } from '@/lib/discover/data/network';
import { LANDING_CRUMB } from '@/lib/discover/landingCopy';
import type { NetworkLook } from '@/lib/discover/network/look';
import { getNetworkSince } from '@/lib/discover/network/since';
import { sinceLine } from '@/lib/discover/network/sinceLine';
import {
  formatShows,
  LandingCrumb,
  LandingHero,
  SpotlightSkeleton,
} from '../../_discover/landing';
import PerBreakpoint from '../../_discover/landing/PerBreakpoint';
import NetworkLogo from './NetworkLogo';
import NetworkSpotlight from './NetworkSpotlight';

export type NetworkEntry = Readonly<{
  id: number;
  name: string;
  slug: string;
  description: string;
  phoneDescription?: string;
  since?: Readonly<{ year: number; originals?: true }>;
}>;

const TITLE_ID = 'network-title';
const BAR = cn('block rounded-8', GHOST_FILL);
const FAILED_BAR = cn('block rounded-8', GHOST_LOOK.failed);

export const networkCrumb = <LandingCrumb {...LANDING_CRUMB.network} />;

const LOGO_BAR = `${BAR} h-12 w-40 md:h-18 md:w-56`;
const logoGhost = <span aria-hidden className={LOGO_BAR} />;

/** The meta line's place while it loads: the width of "United States · 381 series · Since 1972" (215 on a phone, which drops the year) */
const META_BAR = `${BAR} mt-3 h-5 w-54 md:mt-4 md:w-76`;
const metaGhost = <span aria-hidden className={META_BAR} />;

async function NetworkMark({
  keep,
  network,
}: Readonly<{ keep: boolean; network: NetworkEntry }>) {
  const details = await getNetworkDetails(network.id);
  // the logo is unavailable: the name, as for a network without a logo
  if (isUnavailable(details)) {
    return network.name;
  }
  return details?.logo ? (
    <NetworkLogo
      keep={keep}
      logo={details.logo}
      silhouette={details.logoSilhouette}
    />
  ) : (
    network.name
  );
}

const failedItem = (size: string) => {
  const barClass = cn(FAILED_BAR, 'h-5 shrink-0', size);
  return <span aria-hidden className={barClass} />;
};

/** Country · "381 series" · "Since 1972" (the year is dropped on a phone) */
async function NetworkMeta({ network }: Readonly<{ network: NetworkEntry }>) {
  const [details, facts, firstShow] = await Promise.all([
    getNetworkDetails(network.id),
    getLandingFacts('network', network.slug),
    // some networks have a known year: no read for those
    network.since ? null : getNetworkSince(network.id),
  ]);
  // each item has its own read: one that failed shows its own dashed bar,
  // the others still show (a failed count must not blank the country)
  return (
    <MetaRow className="mt-3 md:mt-4">
      {isUnavailable(details) ? (
        failedItem('w-24')
      ) : (
        <MetaItem icon={globeGlyph}>{details?.country ?? null}</MetaItem>
      )}
      {isUnavailable(facts) ? (
        failedItem('w-26')
      ) : (
        <MetaItem icon={seasonGlyph}>
          {facts ? formatShows(facts.count) : null}
        </MetaItem>
      )}
      {isUnavailable(firstShow) ? (
        failedItem('w-28 max-md:hidden')
      ) : (
        <MetaItem className="max-md:hidden" icon={calendarGlyph}>
          {sinceLine(network, firstShow)}
        </MetaItem>
      )}
    </MetaRow>
  );
}

/**
 * The crumb, the name and the line need no API; the logo, the meta line and the
 * tile come from cached loaders, each in its own Suspense.
 */
export default function NetworkHero({
  look,
  network,
}: Readonly<{ look: NetworkLook; network: NetworkEntry }>) {
  const tile = (
    <Suspense fallback={<SpotlightSkeleton />}>
      <NetworkSpotlight networkId={network.id} />
    </Suspense>
  );
  return (
    <LandingHero aside={tile} labelledBy={TITLE_ID}>
      {networkCrumb}
      <h1
        aria-label={network.name}
        // 8 under the crumb (the hero's crumb margin on lg)
        className="mt-2 font-display text-display text-white lg:mt-0"
        id={TITLE_ID}
      >
        <Suspense fallback={logoGhost}>
          <NetworkMark keep={look.keepLogo} network={network} />
        </Suspense>
      </h1>
      <PageName name={network.name} />
      <Suspense fallback={metaGhost}>
        <NetworkMeta network={network} />
      </Suspense>
      <p className="mt-3 max-w-[560px] text-body-sm text-white/80">
        <PerBreakpoint
          desktop={network.description}
          phone={network.phoneDescription}
        />
      </p>
    </LandingHero>
  );
}
