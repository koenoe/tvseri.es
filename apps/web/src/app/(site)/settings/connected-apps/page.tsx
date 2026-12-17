import type { Metadata } from 'next';
import PlexSkeleton from '@/components/connections/PlexSkeleton';
import { RailPairingProvider } from '@/components/connections/rail/RailPairing';
import { HowItWorksDialog } from '@/components/extension/HowItWorks';
import StreamedSlot from '@/components/ui/StreamedSlot';
import { CONNECTIONS_LEDE } from '@/lib/connections/copy';
import SectionErrorBoundary from '../_components/SectionErrorBoundary';
import SectionHeader from '../_components/SectionHeader';
import MediaServer from './_components/MediaServer';
import RailBroughtIn from './_components/rail/RailBroughtIn';
import RailExtension from './_components/rail/RailExtension';
import ServiceCards from './_components/ServiceCards';
import ServicesSkeleton from './_components/ServicesSkeleton';
import { loadAnythingConnected } from './_data/anythingConnected';
import { loadOpenApp } from './_data/appNeedingYou';

/** Each part's skeleton: its hole's fallback and its failure's space */
const plexSkeleton = <PlexSkeleton />;

/**
 * Media server's place: empty while Plex is linked (its pass is in the
 * wallet), and while its ghost is, where this browser last saw it linked
 * (`PlexSkeleton`), so the column's gap goes with it
 */
const MEDIA_SERVER =
  'max-lg:order-6 has-[>[data-slot=plex]:empty]:hidden [html:is([data-plex=wait],[data-plex=on],[data-plex=paused])_&:has(>[data-placeholder=plex])]:hidden';
const servicesSkeleton = <ServicesSkeleton />;

export const metadata: Metadata = { title: 'Connected apps' };

type Props = Readonly<{
  searchParams: Promise<
    Readonly<Record<string, string | string[] | undefined>>
  >;
}>;

/**
 * Connected apps (`passes-spec` §2): the wallet column (420) and the rail
 * (the extension, then Brought in). On a phone one column: the extension's
 * card above the services, Brought in after them. `?app=netflix` opens
 * that pass (a History tag's link), as one that needs the viewer does.
 */
export default function Page({ searchParams }: Props) {
  // Not awaited: the services' boundary reads them as they stream in
  const openApp = loadOpenApp(searchParams);
  const anythingConnected = loadAnythingConnected();
  return (
    <RailPairingProvider>
      {/* One column on a phone (`passes-spec` §2, m390): the header, the
          wallet, Brought in, the extension's card just above the rows, then
          Plex; with nothing connected, How it works in full comes last
          (pass.css). The columns' wrappers are `contents` there, so their
          parts take those places by `order`. From lg: the wallet's column
          and the rail */}
      <section
        className="grid grid-cols-1 gap-8 lg:gap-y-6 lg:grid-cols-[420px_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-12"
        data-connected-apps=""
        data-testid="route-settings-connected-apps"
      >
        <div className="order-1 lg:col-start-1 lg:row-start-1">
          <SectionHeader lede={CONNECTIONS_LEDE} title="Connected apps" />
        </div>
        <div className="max-lg:contents lg:col-start-1 lg:row-start-2 lg:flex lg:flex-col lg:gap-8">
          <SectionErrorBoundary
            placeholder={servicesSkeleton}
            what="Your streaming services"
          >
            <StreamedSlot
              className="max-lg:contents"
              fallback={servicesSkeleton}
              name="services"
            >
              <ServiceCards openApp={openApp} />
            </StreamedSlot>
          </SectionErrorBoundary>
          {/* Plex while it isn't linked; linked, it is a pass in the
              wallet and this holds nothing, so it takes no gap */}
          <div className={MEDIA_SERVER} data-follows="" data-wallet-hides="">
            <SectionErrorBoundary placeholder={plexSkeleton} what="Plex">
              <StreamedSlot fallback={plexSkeleton} name="plex">
                <MediaServer />
              </StreamedSlot>
            </SectionErrorBoundary>
          </div>
        </div>
        <div className="max-lg:contents lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:flex lg:flex-col lg:gap-6">
          {/* Beside the wallet on a computer, under it on a phone, where
              they slide with its reorder (`slideBelow` takes what's under) */}
          <div className="max-lg:order-4" data-follows="">
            <RailExtension />
          </div>
          <div
            className="max-lg:order-3"
            data-follows=""
            data-rail-brought-in=""
          >
            <RailBroughtIn anythingConnected={anythingConnected} />
          </div>
        </div>
      </section>
      {/* The wallet's row and a connect step's button open it here, never
          leaving Settings */}
      <HowItWorksDialog />
    </RailPairingProvider>
  );
}
