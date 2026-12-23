import type { Metadata } from 'next';
import ExtensionHere from '@/components/connections/ExtensionHere';
import PlexSkeleton from '@/components/connections/PlexSkeleton';
import { RailPairingProvider } from '@/components/connections/rail/RailPairing';
import { HowItWorksDialog } from '@/components/extension/HowItWorks';
import StreamedSlot from '@/components/ui/StreamedSlot';
import { appAsked } from '@/lib/connections/appAsked';
import { CONNECTIONS_LEDE } from '@/lib/connections/copy';
import SectionErrorBoundary from '../_components/SectionErrorBoundary';
import SectionHeader from '../_components/SectionHeader';
import MediaServer from './_components/MediaServer';
import RailBroughtIn from './_components/rail/RailBroughtIn';
import RailExtension from './_components/rail/RailExtension';
import ServiceCards from './_components/ServiceCards';
import ServicesSkeleton from './_components/ServicesSkeleton';
import { loadAnythingConnected } from './_data/anythingConnected';

/** Each part's skeleton: its hole's fallback and its failure's space */
const plexSkeleton = <PlexSkeleton />;

/**
 * Media server's place: empty while Plex is linked (its pass is in the
 * wallet), and while its ghost is, where this browser last saw it linked
 * (`PlexSkeleton`), so the column's gap goes with it
 */
const MEDIA_SERVER =
  'max-xl:order-6 xl:mt-10 has-[>[data-slot=plex]:empty]:hidden [html[data-plex]_&:has(>[data-placeholder=plex])]:hidden';
const servicesSkeleton = <ServicesSkeleton />;

export const metadata: Metadata = { title: 'Connected apps' };

type Props = Readonly<{
  searchParams: Promise<
    Readonly<Record<string, string | string[] | undefined>>
  >;
}>;

/**
 * On a computer the extension's card steps aside once it's there: the title
 * row says so. Checking counts as there while anything is connected, as it
 * nearly always is, so the column doesn't jump; not where the first paint
 * knows it is missing (`data-extension` on <html>)
 */
const EXTENSION =
  'max-xl:order-3 xl:has-[[data-extension-card=present]]:not-has-[[data-rail-pairing]>*]:hidden xl:[html:not([data-extension=missing])_[data-connected-apps]:has([data-wallet])_&]:has-[[data-extension-card=checking]]:hidden';

/**
 * Connected apps (`DESIGN.md`): the passes (340) and, beside them from 1280,
 * what they brought in (532), where an opened pass lies over it. Under 1280
 * one column, and an opened pass is the whole page. `?app=netflix` opens
 * that pass (a History tag's link).
 */
export default function Page({ searchParams }: Props) {
  // Not awaited: the services' boundary reads it as they stream in
  const asked = searchParams.then(({ app }) => appAsked(app));
  const anythingConnected = loadAnythingConnected();
  return (
    <RailPairingProvider>
      {/* Under 1280 one column: the title, the passes, the extension's card,
          Brought in, the rows, then Plex. The columns' wrappers are
          `contents` there, so their parts take those places by `order`.
          `data-wallet-fades`: gone while a pass is open over the page;
          `data-wallet-beside`: under its panel from 1280 (pass.css) */}
      <section
        className="grid grid-cols-1 gap-8 xl:grid-cols-[340px_532px] xl:grid-rows-[auto_1fr] xl:gap-y-6"
        data-connected-apps=""
        data-testid="route-settings-connected-apps"
      >
        <div
          className="order-1 xl:col-span-2 xl:row-start-1 xl:flex xl:items-end xl:justify-between xl:gap-8"
          data-wallet-fades=""
        >
          <div className="min-w-0">
            <SectionHeader lede={CONNECTIONS_LEDE} title="Connected apps" />
          </div>
          <div className="max-xl:hidden">
            <ExtensionHere />
          </div>
        </div>
        <div
          className="max-xl:contents xl:relative xl:col-start-1 xl:row-start-2 xl:self-start"
          data-wallet-column=""
        >
          <SectionErrorBoundary
            placeholder={servicesSkeleton}
            what="Your streaming services"
          >
            <StreamedSlot
              className="max-xl:contents"
              fallback={servicesSkeleton}
              name="services"
            >
              <ServiceCards asked={asked} />
            </StreamedSlot>
          </SectionErrorBoundary>
          {/* Plex while it isn't linked; linked, it is a pass in the
              wallet and this holds nothing, so it takes no gap */}
          <div
            className={MEDIA_SERVER}
            data-wallet-fades=""
            data-wallet-follows=""
          >
            <SectionErrorBoundary placeholder={plexSkeleton} what="Plex">
              <StreamedSlot fallback={plexSkeleton} name="plex">
                <MediaServer />
              </StreamedSlot>
            </SectionErrorBoundary>
          </div>
        </div>
        <div
          className="max-xl:contents xl:col-start-2 xl:row-start-2 xl:flex xl:flex-col xl:gap-6 xl:*:shrink-0"
          data-wallet-beside=""
        >
          <div className={EXTENSION} data-wallet-fades="">
            <RailExtension />
          </div>
          <div className="max-xl:order-4" data-wallet-fades="">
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
