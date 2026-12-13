import type { Metadata } from 'next';

import StreamedSlot from '@/components/ui/StreamedSlot';
import { PASSKEYS_LEDE } from '@/lib/passkeys/passkeyCopy';

import SectionErrorBoundary from '../_components/SectionErrorBoundary';
import SectionHeader from '../_components/SectionHeader';
import PasskeysHole from './_components/PasskeysHole';
import PasskeysSkeleton from './_components/PasskeysSkeleton';

/** The hole's fallback and its failure's space */
const skeleton = <PasskeysSkeleton />;

export const metadata: Metadata = { title: 'Passkeys' };

export default function Page() {
  return (
    <section
      className="flex flex-col gap-6"
      data-testid="route-settings-passkeys"
    >
      <SectionHeader lede={PASSKEYS_LEDE} title="Passkeys" />
      <SectionErrorBoundary placeholder={skeleton} what="Your passkeys">
        <StreamedSlot fallback={skeleton} name="passkeys">
          <PasskeysHole />
        </StreamedSlot>
      </SectionErrorBoundary>
    </section>
  );
}
