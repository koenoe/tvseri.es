import type { Metadata } from 'next';
import Link from 'next/link';
import { HowItWorksDialog } from '@/components/extension/HowItWorks';
import { listOrderGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import StreamedSlot from '@/components/ui/StreamedSlot';
import { NOTE_LINK } from '../_components/noteLink';
import SectionErrorBoundary from '../_components/SectionErrorBoundary';
import SectionHeader from '../_components/SectionHeader';
import AppGroup from './_components/AppGroup';
import { AppsAccordion } from './_components/AppsAccordion';
import ExtensionStatus from './_components/ExtensionStatus';
import ExtensionStatusSkeleton from './_components/ExtensionStatusSkeleton';
import { APP_CARDS_CLASS } from './_components/layout';
import PlexCard from './_components/PlexCard';
import PlexNote from './_components/PlexNote';
import PlexSkeleton from './_components/PlexSkeleton';
import ServiceCards from './_components/ServiceCards';
import ServicesSkeleton from './_components/ServicesSkeleton';
import { loadOpenApp } from './_data/appNeedingYou';

/** Each card's skeleton: its hole's fallback and its failure's space */
const plexSkeleton = <PlexSkeleton />;
const servicesSkeleton = <ServicesSkeleton />;

/** How streaming services connect: the extension's own line, streamed in */
const extensionLine = (
  <StreamedSlot fallback={<ExtensionStatusSkeleton />} name="extension">
    <ExtensionStatus />
  </StreamedSlot>
);

/** What Plex needs: always the same */
const PLEX_NOTE = <PlexNote />;

/** Why Netflix is first and HBO Max last: the cards' order, said once */
const ORDER_HINT = (
  <p className="-mt-1.5 flex items-center gap-2 text-meta text-white/60">
    <Icon className="shrink-0" glyph={listOrderGlyph} size={14} />
    <span>
      Problems first, then in the order of your{' '}
      <Link className={NOTE_LINK} href="/settings/streaming-services">
        streaming services
      </Link>
    </span>
  </p>
);

export const metadata: Metadata = { title: 'Connected apps' };

type Props = Readonly<{
  searchParams: Promise<
    Readonly<Record<string, string | string[] | undefined>>
  >;
}>;

/**
 * Connected apps, grouped by how they connect: the streaming services
 * (through the extension, its status line in their heading; most used
 * first) and the media server (Plex's webhook), each card streamed in;
 * How it works opens over the page. `?app=netflix` opens that card (a
 * History tag's link), as a card that needs the viewer opens on its own.
 */
export default function Page({ searchParams }: Props) {
  // Not awaited: each card's own boundary reads it as it streams in
  const needsYou = loadOpenApp(searchParams);
  return (
    <section
      className="flex flex-col gap-6"
      data-testid="route-settings-connected-apps"
    >
      <SectionHeader
        lede="Your streaming services and media server mark episodes watched here."
        title="Connected apps"
      />
      <AppsAccordion needsYou={needsYou}>
        <div className="flex flex-col gap-8">
          <AppGroup
            hint={ORDER_HINT}
            note={extensionLine}
            title="Streaming services"
          >
            {/* One hole for the group: its order (problems first) is the
                statuses', read once; each card still streams on its own */}
            <SectionErrorBoundary
              placeholder={servicesSkeleton}
              what="Your streaming services"
            >
              <StreamedSlot
                className={APP_CARDS_CLASS}
                fallback={servicesSkeleton}
                name="services"
              >
                <ServiceCards />
              </StreamedSlot>
            </SectionErrorBoundary>
          </AppGroup>
          <AppGroup note={PLEX_NOTE} title="Media server">
            <SectionErrorBoundary placeholder={plexSkeleton} what="Plex">
              <StreamedSlot fallback={plexSkeleton} name="plex">
                <PlexCard />
              </StreamedSlot>
            </SectionErrorBoundary>
          </AppGroup>
        </div>
      </AppsAccordion>
      {/* A card's How it works opens the drawing here, never leaving Settings */}
      <HowItWorksDialog />
    </section>
  );
}
