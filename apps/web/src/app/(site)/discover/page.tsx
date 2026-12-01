import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import PerBreakpoint from '@/app/(site)/_discover/landing/PerBreakpoint';
import Page from '@/components/background/Page';
import { rulerGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import GuardedSection from '@/components/ui/row/GuardedSection';
import RowLink from '@/components/ui/row/RowLink';
import RowSkeleton from '@/components/ui/row/RowSkeleton';
import AllTimeFavourites from './_components/AllTimeFavourites';
import GoDeeper, {
  GO_DEEPER_HEADING,
  GO_DEEPER_ID,
} from './_components/GoDeeper';
import HubSection from './_components/HubSection';
import { GoDeeperCardGhost } from './_components/HubSkeletons';
import HubTitle from './_components/HubTitle';
import { DecadeSkeleton } from './_components/sections/DecadeGrid';
import DecadeTiles from './_components/sections/DecadeTiles';
import { DurationSkeleton } from './_components/sections/DurationRow';
import DurationTiles from './_components/sections/DurationTiles';
import EssentialsCard, {
  EssentialsSkeleton,
} from './_components/sections/EssentialsCard';
import { GenreSkeleton } from './_components/sections/GenreMasonry';
import GenreTiles from './_components/sections/GenreTiles';
import { NetworkSkeleton } from './_components/sections/NetworkGrid';
import NetworkTiles from './_components/sections/NetworkTiles';
import ThemeTiles, { ThemeSkeleton } from './_components/sections/ThemeTiles';
import { WhereSkeleton } from './_components/sections/WherePair';
import WhereTiles from './_components/sections/WhereTiles';
import { COUNTRY_TILES, LANGUAGE_TILES } from './_data/hubTiles';

export const metadata: Metadata = {
  description:
    'Browse TV by how long it is, when it was made, where it’s from, its language, its network, its themes and its genre.',
  title: 'Discover',
};

/** A section that isn't a row: its skeleton while it streams, and under the failed card */
function Streamed({
  children,
  id,
  skeleton,
  title,
}: Readonly<{
  children: ReactNode;
  id: string;
  skeleton: ReactNode;
  title: string;
}>) {
  return (
    <GuardedSection
      fallback={skeleton}
      id={id}
      inset="flush"
      placeholder={skeleton}
      title={title}
    >
      {children}
    </GuardedSection>
  );
}

const GENRE_NOTE = (
  <span className="flex items-center gap-1.5 text-meta text-white/60 max-md:hidden">
    <Icon glyph={rulerGlyph} size={13} />
    Width follows the number of series (√), one scale for all fifteen
  </span>
);

/**
 * The Discover hub: one page, each way in laid out like what it offers
 * (a ruler of lengths, a timeline, a pair, a strip of networks, genres
 * sized by what is in them), the same page for every visitor, cached whole.
 * Every tile opens its own page. The viewer's parts load on the client: the
 * region line (`/api/region`) and the Watched labels. Each section streams
 * on its own and fails on its own; the names and lines above them are in
 * the shell.
 */
export default function DiscoverPage() {
  const goDeeper = (
    <RowSkeleton
      id={GO_DEEPER_ID}
      look="hub"
      name={GO_DEEPER_ID}
      tileGhost={<GoDeeperCardGhost />}
      tiles="card"
      {...GO_DEEPER_HEADING}
    />
  );
  const where = (
    <WhereSkeleton country={COUNTRY_TILES} language={LANGUAGE_TILES} />
  );
  return (
    <Page>
      <div
        className="flex flex-col gap-12 pt-2.5 md:gap-16 md:pt-9"
        data-testid="route-discover"
      >
        <HubTitle />
        <HubSection
          description={
            <PerBreakpoint
              desktop="Four lengths on one ruler, shortest first; a wider tile is a longer watch. Ended series sit apart."
              phone="Shortest first; a wider tile is a longer watch."
            />
          }
          id="duration"
          title="Duration"
        >
          <Streamed
            id="duration-tiles"
            skeleton={<DurationSkeleton />}
            title="Duration"
          >
            <DurationTiles />
          </Streamed>
        </HubSection>
        <AllTimeFavourites />
        <GuardedSection
          fallback={goDeeper}
          id={GO_DEEPER_ID}
          look="hub"
          tiles="card"
          {...GO_DEEPER_HEADING}
        >
          <GoDeeper />
        </GuardedSection>
        <HubSection
          description={
            <PerBreakpoint
              desktop="By the decade a series first aired, oldest on the left. Before 1990 opens every older decade."
              phone="By the decade a series first aired. Opens at now; swipe back in time."
            />
          }
          id="decade"
          title="Decade"
        >
          <Streamed
            id="decade-tiles"
            skeleton={<DecadeSkeleton />}
            title="Decade"
          >
            <DecadeTiles />
          </Streamed>
        </HubSection>
        <HubSection
          description="Where a series was made, and the language it was made in."
          id="country-and-language"
          title="Country and language"
        >
          <Streamed
            id="country-and-language-tiles"
            skeleton={where}
            title="Country and language"
          >
            <WhereTiles />
          </Streamed>
        </HubSection>
        <HubSection
          actions={
            <RowLink className="md:hidden" href="/network" label="All" />
          }
          description="The channel or service that first showed it."
          id="network"
          title="Network"
        >
          {/* today's Essentials fails on its own: the network tiles stay */}
          <Streamed
            id="essentials"
            skeleton={<EssentialsSkeleton />}
            title="Essentials"
          >
            <EssentialsCard />
          </Streamed>
          <Streamed
            id="network-tiles"
            skeleton={<NetworkSkeleton />}
            title="Network"
          >
            <NetworkTiles />
          </Streamed>
        </HubSection>
        <HubSection
          description="Themes from TMDB’s keywords, five we keep coming back to."
          id="theme"
          title="Theme"
        >
          <Streamed id="theme-tiles" skeleton={<ThemeSkeleton />} title="Theme">
            <ThemeTiles />
          </Streamed>
        </HubSection>
        <HubSection
          actions={GENRE_NOTE}
          description={
            <span className="md:hidden">
              The wider the tile, the more series.
            </span>
          }
          id="genre"
          title="Genre"
        >
          <Streamed id="genre-tiles" skeleton={<GenreSkeleton />} title="Genre">
            <GenreTiles />
          </Streamed>
        </HubSection>
      </div>
    </Page>
  );
}
