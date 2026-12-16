'use client';

import type { AppWelcomeTop } from '@tvseri.es/schemas';
import { regionName } from '@tvseri.es/utils';
import { useCallback, useState } from 'react';

import PopularCard from '@/components/services/PopularCard';
import { useRegionPicker } from '@/components/services/useRegionPicker';
import { useSavedRegion } from '@/lib/region/useSavedRegion';
import { droppedServices } from '@/lib/watchProviders/dropped';
import { popularLabel } from '@/lib/watchProviders/popular';
import { heldIds } from '@/lib/watchProviders/sameService';
import type { useSelectedServices } from '@/lib/watchProviders/useSelectedServices';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';
import { droppedNote } from '@/lib/welcome/words';

import type { WelcomeView } from '../../_lib/types';
import { CENTERED_WIDE_COLUMN } from '../layout';
import StepHead from '../StepHead';
import TopPill from '../TopPill';
import { serviceSlotClass } from '../viewportFit';
import WelcomeScroll from '../WelcomeScroll';
import RegionLine from './services/RegionLine';
import ServiceGhostGrid from './services/ServiceGhostGrid';
import { RegionFailed } from './services/ServicesPlaceholders';
import { useServicesPicker } from './services/useServicesPicker';
import { useTopRefresh } from './services/useTopRefresh';

type Props = Readonly<{
  onTop: (top: AppWelcomeTop | null) => void;
  services: ReturnType<typeof useSelectedServices>;
  top: AppWelcomeTop | null;
  view: WelcomeView;
}>;

/**
 * Step 1 (Services): picks streaming services in place under the region
 * line and its country list. A saved change of services or region clears
 * the cached suggestions and reads today's top series again for the ground.
 */
export default function ServicesStep({ onTop, services, top, view }: Props) {
  const { welcome } = view;
  const { choose, committed, pending, region } = useSavedRegion(view.region);
  // The country this visit switched to: the note names what it left out
  const [switchedTo, setSwitchedTo] = useState<string | null>(null);
  const onPick = useCallback(
    (code: string) => {
      if (code !== region) {
        setSwitchedTo(code);
      }
      choose(code, true);
    },
    [choose, region],
  );
  const picker = useRegionPicker(region, onPick);
  // pressed as the same service too: a pick under another region's id
  const pickedIds = heldIds(services.selected, view.providers);
  const { query, rest, setQuery, showAll, toggleAll } = useServicesPicker(
    view.providers,
    pickedIds,
  );
  const committedScope = {
    region: committed,
    services: services.committed.map((provider) => provider.id),
  };
  useTopRefresh(committedScope, onTop);

  const country = regionName(region);
  // Only once the switched-to country's services are the ones on the page
  const landed = switchedTo === region && view.region === region && !pending;
  const dropped = landed
    ? droppedNote(droppedServices(services.selected, view.providers), country)
    : null;
  const origin =
    switchedTo !== null || view.regionFrom === 'account'
      ? WELCOME_COPY.region.fromAccount
      : WELCOME_COPY.region.fromBrowser;
  const line = fill(WELCOME_COPY.region.line, { country, origin });
  const label =
    view.providers.length === 0
      ? WELCOME_COPY.region.popular
      : popularLabel(country, query);
  const pickedCount = services.selected.length;
  const count =
    pickedCount > 0
      ? fill(welcome.services.picked, { n: pickedCount })
      : welcome.services.none;
  const pick = { count, picked: pickedIds, slotClass: serviceSlotClass };
  const placeholder = pending ? (
    <ServiceGhostGrid pulse />
  ) : view.providers.length === 0 ? (
    <RegionFailed />
  ) : undefined;

  return (
    <div className="relative h-full">
      <WelcomeScroll>
        <main className={CENTERED_WIDE_COLUMN}>
          <StepHead body={welcome.services.body} title={welcome.services.title}>
            <div className="max-w-full pt-2">
              <TopPill top={top} />
            </div>
          </StepHead>
          <PopularCard
            label={label}
            onQuery={setQuery}
            onToggle={services.toggle}
            onToggleAll={toggleAll}
            pick={pick}
            placeholder={placeholder}
            query={query}
            rest={rest}
            showAll={showAll}
          >
            <RegionLine
              code={region}
              country={country}
              dropped={dropped}
              line={line}
              picker={picker}
            />
          </PopularCard>
        </main>
      </WelcomeScroll>
    </div>
  );
}
