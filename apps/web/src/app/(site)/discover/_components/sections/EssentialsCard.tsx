import { hasEnoughPosters } from '@tvseri.es/constants';
import Link from 'next/link';

import { getGoDeeper } from '@/app/(site)/_discover/data/goDeeper';
import {
  DEFAULT_LOGO_RATIO,
  getNetworkDetails,
} from '@/app/(site)/_discover/data/network';
import { arrowRightGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { RowErrorCard } from '@/components/ui/row/RowError';
import { GHOST_LOOK, GhostLine } from '@/components/ui/row/RowGhosts';
import RowLink from '@/components/ui/row/RowLink';
import { POSTER_TILE } from '@/components/ui/tile/PosterTile';
import { isUnavailable } from '@/lib/cache/unavailable';
import { pluralCapped } from '@/lib/format/text';
import landingPath from '@/lib/routing/landingPath';

import { withYear } from '../../_data/hubShow';
import EssentialsTitle, { EssentialsTitleGhost } from '../EssentialsTitle';
import HubPoster from '../HubPoster';
import EssentialsFrame, { ESSENTIALS_POSTERS } from './EssentialsFrame';

/**
 * Today's network Essentials, opening the Network section: the network's
 * logo and "Essentials", its essential series and its landing ("All 99
 * series"). The network changes each day (API). Desktop: seven posters
 * across; a phone: a row of posters, the next cut at the card's edge.
 */
export default async function EssentialsCard() {
  const goDeeper = await getGoDeeper();
  if (isUnavailable(goDeeper)) {
    return <EssentialsFailed />;
  }
  const { essentials } = goDeeper;
  const { network } = essentials;
  // the API leaves out a list under three posters; an older cached day too
  if (!hasEnoughPosters(essentials.items.length)) {
    return null;
  }
  const found = await getNetworkDetails(network.id);
  // without the logo, the name is the title
  const details = isUnavailable(found) ? null : found;
  const href = landingPath('network', network.slug);
  const total = pluralCapped(essentials.total, 'series', 'series');
  // a phone has no logo beside it: the row names the network
  const named = `${network.name} series`;
  const phoneTotal = pluralCapped(essentials.total, named, named);
  const title = (
    <EssentialsTitle
      href={href}
      logo={details?.logo ?? null}
      name={network.name}
      // the logo's own ratio (read from the file) sizes its box before it
      // loads, so "Essentials" never moves; 4:1 when unknown
      ratio={details?.logoRatio ?? DEFAULT_LOGO_RATIO}
      silhouette={details?.logoSilhouette ?? true}
    />
  );
  const all = (
    <Link
      className="flex min-h-11 items-center gap-2 text-meta font-medium text-white/80 md:hidden"
      href={href}
    >
      <Icon glyph={arrowRightGlyph} size={14} />
      {`All ${phoneTotal}`}
    </Link>
  );
  return (
    <EssentialsFrame
      all={all}
      pill={<RowLink href={href} label={`All ${total}`} />}
      title={title}
    >
      {essentials.items.map((show) => (
        <li key={show.id}>
          <HubPoster show={withYear(show)} />
        </li>
      ))}
    </EssentialsFrame>
  );
}

const POSTER_GHOST = `block aspect-2/3 rounded-10 ${GHOST_LOOK.loading}`;

/** Essentials while it loads: the card, its title's logo ghost, a ghost per poster and its two lines */
export function EssentialsSkeleton() {
  return (
    <div aria-busy data-placeholder="essentials">
      <EssentialsFrame title={<EssentialsTitleGhost />}>
        {ESSENTIALS_POSTERS.map((slot) => (
          <li className={POSTER_TILE} key={slot}>
            <span className={POSTER_GHOST} />
            <span className="flex flex-col md:gap-2">
              <GhostLine className="h-5 md:h-6" look="loading" width="w-3/4" />
              <GhostLine className="h-5" look="loading" width="w-1/2" />
            </span>
          </li>
        ))}
      </EssentialsFrame>
    </div>
  );
}

const FAILED_POSTER = `block aspect-2/3 rounded-10 ${GHOST_LOOK.failed}`;

/** Essentials unavailable: the card's frame with the failed card over it; the network tiles below stay */
function EssentialsFailed() {
  return (
    <div className="relative">
      <div aria-hidden inert>
        <EssentialsFrame title="Essentials">
          {ESSENTIALS_POSTERS.map((slot) => (
            <li key={slot}>
              <span className={FAILED_POSTER} />
            </li>
          ))}
        </EssentialsFrame>
      </div>
      <RowErrorCard state="unavailable" title="Essentials" />
    </div>
  );
}
