import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import PerBreakpoint from '@/app/(site)/_discover/landing/PerBreakpoint';
import Page from '@/components/background/Page';
import { rulerGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import GuardedSection from '@/components/ui/row/GuardedSection';
import RowLink from '@/components/ui/row/RowLink';
import RowSkeleton from '@/components/ui/row/RowSkeleton';
import {
  DISCOVER_PAGE_DESCRIPTION,
  DISCOVER_PAGE_TITLE,
  DISCOVER_SECTIONS,
} from '@/lib/discover/hubCopy';
import { COUNTRY_TILES, LANGUAGE_TILES } from '@/lib/discover/hubTiles';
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

export const metadata: Metadata = {
  description: DISCOVER_PAGE_DESCRIPTION,
  title: DISCOVER_PAGE_TITLE,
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
    {DISCOVER_SECTIONS.genre.desktopNote}
  </span>
);

/**
 * The same page for every visitor, cached whole. The viewer's parts load on the
 * client: the region line (`/api/region`) and the Watched labels. Each section
 * streams on its own and fails on its own; the names and lines above them are
 * in the shell.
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
              desktop={DISCOVER_SECTIONS.duration.desktop}
              phone={DISCOVER_SECTIONS.duration.phone}
            />
          }
          id={DISCOVER_SECTIONS.duration.id}
          title={DISCOVER_SECTIONS.duration.title}
        >
          <Streamed
            id="duration-tiles"
            skeleton={<DurationSkeleton />}
            title={DISCOVER_SECTIONS.duration.title}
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
              desktop={DISCOVER_SECTIONS.decade.desktop}
              phone={DISCOVER_SECTIONS.decade.phone}
            />
          }
          id={DISCOVER_SECTIONS.decade.id}
          title={DISCOVER_SECTIONS.decade.title}
        >
          <Streamed
            id="decade-tiles"
            skeleton={<DecadeSkeleton />}
            title={DISCOVER_SECTIONS.decade.title}
          >
            <DecadeTiles />
          </Streamed>
        </HubSection>
        <HubSection
          description={DISCOVER_SECTIONS.countryAndLanguage.description}
          id={DISCOVER_SECTIONS.countryAndLanguage.id}
          title={DISCOVER_SECTIONS.countryAndLanguage.title}
        >
          <Streamed
            id="country-and-language-tiles"
            skeleton={where}
            title={DISCOVER_SECTIONS.countryAndLanguage.title}
          >
            <WhereTiles />
          </Streamed>
        </HubSection>
        <HubSection
          actions={
            <RowLink
              className="md:hidden"
              href="/network"
              label={DISCOVER_SECTIONS.network.actionLabel}
            />
          }
          description={DISCOVER_SECTIONS.network.description}
          id={DISCOVER_SECTIONS.network.id}
          title={DISCOVER_SECTIONS.network.title}
        >
          {/* today's Essentials fails on its own: the network tiles stay */}
          <Streamed
            id={DISCOVER_SECTIONS.essentials.id}
            skeleton={<EssentialsSkeleton />}
            title={DISCOVER_SECTIONS.essentials.title}
          >
            <EssentialsCard />
          </Streamed>
          <Streamed
            id="network-tiles"
            skeleton={<NetworkSkeleton />}
            title={DISCOVER_SECTIONS.network.title}
          >
            <NetworkTiles />
          </Streamed>
        </HubSection>
        <HubSection
          description={DISCOVER_SECTIONS.theme.description}
          id={DISCOVER_SECTIONS.theme.id}
          title={DISCOVER_SECTIONS.theme.title}
        >
          <Streamed
            id="theme-tiles"
            skeleton={<ThemeSkeleton />}
            title={DISCOVER_SECTIONS.theme.title}
          >
            <ThemeTiles />
          </Streamed>
        </HubSection>
        <HubSection
          actions={GENRE_NOTE}
          description={
            <span className="md:hidden">{DISCOVER_SECTIONS.genre.phone}</span>
          }
          id={DISCOVER_SECTIONS.genre.id}
          title={DISCOVER_SECTIONS.genre.title}
        >
          <Streamed
            id="genre-tiles"
            skeleton={<GenreSkeleton />}
            title={DISCOVER_SECTIONS.genre.title}
          >
            <GenreTiles />
          </Streamed>
        </HubSection>
      </div>
    </Page>
  );
}
