import { hasEnoughPosters } from '@tvseri.es/constants';
import Link from 'next/link';

import { getGoDeeper } from '@/app/(site)/_discover/data/goDeeper';
import {
  DEFAULT_LOGO_RATIO,
  getNetworkDetails,
} from '@/app/(site)/_discover/data/network';
import { arrowRightGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { SectionError } from '@/components/ui/row/RowError';
import { GHOST_LOOK } from '@/components/ui/row/RowGhosts';
import RowLink from '@/components/ui/row/RowLink';
import CaptionGhost from '@/components/ui/tile/caption/CaptionGhost';
import { POSTER_TILE } from '@/components/ui/tile/PosterTile';
import { isUnavailable } from '@/lib/cache/unavailable';
import cn from '@/lib/cn';
import { pluralCapped } from '@/lib/format/text';
import landingPath from '@/lib/routing/landingPath';

import { withYear } from '../../_data/hubShow';
import EssentialsTitle, { EssentialsTitleGhost } from '../EssentialsTitle';
import HubPoster from '../HubPoster';
import EssentialsFrame, {
  ESSENTIALS_ALL_ROW,
  ESSENTIALS_POSTERS,
} from './EssentialsFrame';

/**
 * Today's network Essentials, opening the Network section: the network's
 * logo and "Essentials", its essential series and its landing ("All 99
 * series"). The network changes each day (API). Desktop: seven posters
 * across; a phone: a row of posters, the next cut at the card's edge.
 */
const ALL_LINK = cn(ESSENTIALS_ALL_ROW, 'text-meta font-medium text-white/80');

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
    <Link className={ALL_LINK} href={href}>
      <Icon glyph={arrowRightGlyph} size={14} />
      {`All ${phoneTotal}`}
    </Link>
  );
  const pill = <RowLink href={href} label={`All ${total}`} />;
  return (
    <EssentialsFrame all={all} pill={pill} title={title}>
      {essentials.items.map((show) => (
        <li key={show.id}>
          <HubPoster show={withYear(show)} />
        </li>
      ))}
    </EssentialsFrame>
  );
}

const POSTER_GHOST = `block aspect-2/3 rounded-10 ${GHOST_LOOK.loading}`;
/** The "All 99 FX series" line's bar */
const ALL_BAR = cn('h-3 w-36 rounded-6', GHOST_LOOK.loading);
const titleGhost = <EssentialsTitleGhost />;
const allGhost = (
  <span className={ESSENTIALS_ALL_ROW}>
    <span className={ALL_BAR} />
  </span>
);

/**
 * The card's placeholder, as the loaded card lays out: the title's logo
 * ghost, a ghost per poster with its two lines, and a phone's "All" row
 */
function EssentialsGhost() {
  return (
    <EssentialsFrame all={allGhost} title={titleGhost}>
      {ESSENTIALS_POSTERS.map((slot) => (
        <li className={POSTER_TILE} key={slot}>
          <span className={POSTER_GHOST} />
          <CaptionGhost fill={GHOST_LOOK.loading} />
        </li>
      ))}
    </EssentialsFrame>
  );
}

const essentialsGhost = <EssentialsGhost />;

/** Essentials while it loads */
export function EssentialsSkeleton() {
  return (
    <div aria-busy data-placeholder="essentials">
      {essentialsGhost}
    </div>
  );
}

/**
 * Essentials unavailable: its placeholder, settled, under the failed card
 * (as a thrown read fails in `GuardedSection`); the network tiles below stay
 */
function EssentialsFailed() {
  return (
    <SectionError
      inset="flush"
      placeholder={essentialsGhost}
      state="unavailable"
      title="Essentials"
    />
  );
}
