import { CONNECTION_SERVICES } from '@tvseri.es/schemas';
import type { Metadata } from 'next';
import { HowItWorksDialog } from '@/components/extension/HowItWorks';
import StreamedSlot from '@/components/ui/StreamedSlot';
import SectionErrorBoundary from '../_components/SectionErrorBoundary';
import SectionHeader from '../_components/SectionHeader';
import { connectedService } from '../_lib/services';
import AppGroup from './_components/AppGroup';
import { AppsAccordion } from './_components/AppsAccordion';
import ExtensionStatus from './_components/ExtensionStatus';
import ExtensionStatusSkeleton from './_components/ExtensionStatusSkeleton';
import PlexCard from './_components/PlexCard';
import PlexSkeleton from './_components/PlexSkeleton';
import ServiceCard from './_components/ServiceCard';
import ServiceSkeleton from './_components/ServiceSkeleton';
import { loadOpenApp } from './_data/appNeedingYou';

/** Each card's skeleton: its hole's fallback and its failure's space */
const plexSkeleton = <PlexSkeleton />;
const services = CONNECTION_SERVICES.map((service) => ({
  name: connectedService(service).name,
  service,
  skeleton: <ServiceSkeleton service={service} />,
}));

/** How streaming services connect: the extension's own line, streamed in */
const extensionLine = (
  <StreamedSlot fallback={<ExtensionStatusSkeleton />} name="extension">
    <ExtensionStatus />
  </StreamedSlot>
);

/** How Plex connects: always the same */
const PLEX_NOTE = 'Built in · Needs Plex Pass';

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
          <AppGroup note={extensionLine} title="Streaming services">
            {services.map(({ name, service, skeleton }) => (
              <SectionErrorBoundary
                key={service}
                placeholder={skeleton}
                what={name}
              >
                <StreamedSlot fallback={skeleton} name={service}>
                  <ServiceCard service={service} />
                </StreamedSlot>
              </SectionErrorBoundary>
            ))}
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
