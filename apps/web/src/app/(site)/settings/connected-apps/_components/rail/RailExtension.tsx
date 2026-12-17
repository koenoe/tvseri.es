import type { ConnectionService } from '@tvseri.es/schemas';
import { headers } from 'next/headers';

import ExtensionCard from '@/components/connections/rail/ExtensionCard';
import ExtensionCardGhost from '@/components/connections/rail/ExtensionCardGhost';
import { RailPairingSlot } from '@/components/connections/rail/RailPairing';
import StreamedSlot from '@/components/ui/StreamedSlot';
import {
  browserDevice,
  browserFactsFrom,
} from '@/lib/extension/browserSupport';

const ghost = <ExtensionCardGhost />;

/** The card steps aside while a pairing pass holds the slot above it */
const CARD = '[[data-rail-extension]:has([data-rail-pairing]>*)_&]:hidden';

/**
 * The browser from the request's headers (as `ExtensionStatus` does), so
 * another browser or a phone paints its computer card, in its own words,
 * from the first frame
 */
async function CardForBrowser({
  services,
}: Readonly<{ services?: ReadonlyArray<ConnectionService> }>) {
  const device = browserDevice(browserFactsFrom(await headers()));
  return <ExtensionCard device={device} services={services} />;
}

/**
 * The extension's one place on Connected apps (`passes-spec` §1.6): the
 * slot a pairing pass portals its card into, then the extension's own card
 * in its hole, which steps aside while the slot holds one. The page wraps
 * it and the wallet in `RailPairingProvider`.
 */
export default function RailExtension({
  services,
}: Readonly<{
  /** The services the page offers, in its order (an old extension's check) */
  services?: ReadonlyArray<ConnectionService>;
}>) {
  return (
    <div data-rail-extension="">
      <RailPairingSlot />
      <div className={CARD}>
        <StreamedSlot fallback={ghost} name="extension-card">
          <CardForBrowser services={services} />
        </StreamedSlot>
      </div>
    </div>
  );
}
