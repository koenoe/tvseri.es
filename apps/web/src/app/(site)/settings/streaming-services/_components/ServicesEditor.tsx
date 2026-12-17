'use client';

import type { WatchProvider } from '@tvseri.es/schemas';
import { regionName } from '@tvseri.es/utils';
import { AnimatePresence } from 'motion/react';
import { useCallback, useMemo, useState } from 'react';

import FoldPresence from '@/components/motion/FoldPresence';
import PopularCard from '@/components/services/PopularCard';
import { useRegionPicker } from '@/components/services/useRegionPicker';
import type { RowSyncFacts } from '@/lib/connections/rowSync';
import type { BrowserSupport } from '@/lib/extension/browserSupport';
import { useSavedRegion } from '@/lib/region/useSavedRegion';
import { popularLabel, restOf } from '@/lib/watchProviders/popular';
import { hasMismatch, regionSourceLine } from '@/lib/watchProviders/region';
import { useSelectedServices } from '@/lib/watchProviders/useSelectedServices';
import MismatchLine from './MismatchLine';
import RegionCard from './RegionCard';
import { RowSyncProvider } from './RowSync';
import ServicesShelf from './ServicesShelf';

/**
 * The strip and the country list sit 8px under the region card. Each folds
 * in and out, taking the column's 24px gap back and drawing its own 8px, so
 * the fold's clip, while it moves, never cuts a negative margin.
 */
const UNDER_CARD_FOLD = '-mt-6';
const UNDER_CARD_GAP = 'pt-2';

/**
 * One client island so the region card, the "Popular in …" title and the tiles
 * move together. Everything saves at once with a toast.
 */
export default function ServicesEditor({
  browser,
  detected,
  initialRegion,
  initialSelected,
  providers,
  syncFacts,
}: Readonly<{
  /** Whether this browser can run the extension (a manual-sync row asks it) */
  browser: BrowserSupport;
  /** The visitor's country from the geo header; null when there is none. */
  detected: string | null;
  initialRegion: string;
  initialSelected: ReadonlyArray<WatchProvider>;
  /** The region's services, in TMDB order. */
  providers: ReadonlyArray<WatchProvider>;
  /** Each service that can sync: where it stands, streamed after the list */
  syncFacts: Promise<RowSyncFacts>;
}>) {
  const { choose, region } = useSavedRegion(initialRegion);
  const { reorder, selected, toggle } = useSelectedServices(initialSelected);
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const onPick = useCallback((code: string) => choose(code, true), [choose]);
  const picker = useRegionPicker(region, onPick);

  const rest = useMemo(
    () => restOf({ providers, query, selected, showAll }),
    [providers, query, selected, showAll],
  );

  // The strip and its button leave: focus goes to the card it belongs to
  const { button } = picker;
  const onUseDetected = useCallback(() => {
    if (detected) {
      choose(detected, true);
      button.current?.focus();
    }
  }, [button, choose, detected]);
  const toggleAll = useCallback(() => setShowAll((value) => !value), []);

  const name = regionName(region);
  const regionLineText = regionSourceLine(region, detected);
  const popular = popularLabel(name, query);
  const popularTitle = popularLabel(name, '');
  const mismatch = detected && hasMismatch(region, detected) ? detected : null;
  const chosenPlace = { code: region, name };
  const detectedPlace = mismatch
    ? { code: mismatch, name: regionName(mismatch) }
    : null;
  return (
    <>
      <RegionCard
        buttonRef={button}
        code={region}
        controls={picker.controls}
        line={regionLineText}
        name={name}
        onPreload={picker.preload}
        onToggle={picker.toggle}
        open={picker.open}
      />
      <AnimatePresence initial={false}>
        {detectedPlace ? (
          <FoldPresence className={UNDER_CARD_FOLD} key="mismatch">
            <div className={UNDER_CARD_GAP}>
              <MismatchLine
                chosen={chosenPlace}
                detected={detectedPlace}
                onUseDetected={onUseDetected}
              />
            </div>
          </FoldPresence>
        ) : null}
        {picker.open ? (
          <FoldPresence className={UNDER_CARD_FOLD} key="picker">
            <div className={UNDER_CARD_GAP}>{picker.list}</div>
          </FoldPresence>
        ) : null}
      </AnimatePresence>
      <RowSyncProvider
        browser={browser}
        facts={syncFacts}
        providers={providers}
        region={region}
      >
        <ServicesShelf
          onReorder={reorder}
          onToggle={toggle}
          popularTitle={popularTitle}
          selected={selected}
        />
      </RowSyncProvider>
      <PopularCard
        label={popular}
        onQuery={setQuery}
        onToggle={toggle}
        onToggleAll={toggleAll}
        query={query}
        rest={rest}
        showAll={showAll}
      />
    </>
  );
}
