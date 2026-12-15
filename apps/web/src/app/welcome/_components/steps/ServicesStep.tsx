'use client';

import { type AppWelcomeTop, AppWelcomeTopSchema } from '@tvseri.es/schemas';
import { regionName } from '@tvseri.es/utils';
import { AnimatePresence } from 'motion/react';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as v from 'valibot';

import FoldPresence from '@/components/motion/FoldPresence';
import ComboboxSkeleton from '@/components/services/ComboboxSkeleton';
import Flag from '@/components/services/Flag';
import { POPULAR_GRID_CLASS } from '@/components/services/PopularCard';
import ServicePicker from '@/components/services/ServicePicker';
import Button from '@/components/ui/button/Button';
import { HIT_Y } from '@/components/ui/button/hitArea';
import { CARD_SURFACE } from '@/components/ui/card/cardStyles';
import { PULSE } from '@/components/ui/ghost/ghosts';
import { closeGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import { readAs } from '@/lib/api/readAs';
import cn from '@/lib/cn';
import { createLoader } from '@/lib/lazy/createLoader';
import { useLoader } from '@/lib/lazy/useLoader';
import useRouteRefresh from '@/lib/navigation/useRouteRefresh';
import { useSavedRegion } from '@/lib/region/useSavedRegion';
import { popularLabel } from '@/lib/watchProviders/popular';
import type { useSelectedServices } from '@/lib/watchProviders/useSelectedServices';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';

import { useTiles } from '../../_lib/TilesContext';
import type { WelcomeView } from '../../_lib/types';
import { useViewportSize } from '../../_lib/useViewportSize';
import { CENTERED_WIDE_COLUMN } from '../layout';
import StepHead from '../StepHead';
import TopPill from '../TopPill';
import {
  SERVICE_MAX_SLOTS,
  SERVICE_SLOT_INDICES,
  serviceRestingCount,
  serviceSlotClass,
} from '../viewportFit';
import WelcomeScroll from '../WelcomeScroll';

const NullableTopSchema = v.nullable(AppWelcomeTopSchema);

const formatNames = (names: ReadonlyArray<string>): string => {
  if (names.length <= 1) {
    return names[0] ?? '';
  }
  if (names.length === 2) {
    return `${names[0]} and ${names[1]}`;
  }
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
};

const combobox = createLoader(() =>
  import('@/components/services/CountryCombobox').then(
    (module) => module.default,
  ),
);

const GHOST_GRID_CLASS = cn(POPULAR_GRID_CLASS, PULSE);

function ServiceGhostGrid() {
  return (
    <div aria-hidden="true" className={GHOST_GRID_CLASS}>
      {SERVICE_SLOT_INDICES.map((key) => {
        const ghostClass = cn(
          'flex flex-col items-center gap-2.5 px-2 py-4',
          CARD_SURFACE,
          serviceSlotClass(key),
        );
        return (
          <span className={ghostClass} key={key}>
            <span className={`size-14 rounded-12 ${GHOST_FILL}`} />
            <span className={`h-3 w-14 rounded-4 ${GHOST_FILL}`} />
          </span>
        );
      })}
    </div>
  );
}

type Props = Readonly<{
  onTop: (top: AppWelcomeTop | null) => void;
  services: ReturnType<typeof useSelectedServices>;
  top: AppWelcomeTop | null;
  view: WelcomeView;
}>;

/**
 * Step 1 (Services): picks streaming services in place with the region line
 * and collapsible country combobox. Changing services or region clears cached
 * suggestions and refreshes today's top series for the background ground.
 */
export default function ServicesStep({ onTop, services, top, view }: Props) {
  const { welcome } = view;
  const { resetCaches } = useTiles();
  const {
    choose,
    committed: committedRegion,
    pending: regionPending,
    region,
  } = useSavedRegion(view.region);
  const [regionFrom, setRegionFrom] = useState<'account' | 'locale'>(
    view.regionFrom,
  );
  const [dropped, setDropped] = useState<ReadonlyArray<string>>([]);
  const [switchedRegion, setSwitchedRegion] = useState(false);
  const [open, setOpen] = useState(false);
  const changeButton = useRef<HTMLButtonElement>(null);
  const comboboxId = useId();
  const [CountryCombobox] = useLoader(combobox, open);
  const [retrying, retry] = useRouteRefresh();
  const lastProvidersRef = useRef(view.providers);

  useEffect(() => {
    if (view.providers === lastProvidersRef.current) {
      return;
    }
    lastProvidersRef.current = view.providers;
    if (!switchedRegion || view.providers.length === 0) {
      return;
    }
    const available = new Set(view.providers.map((provider) => provider.id));
    const missing = services.selected
      .filter((provider) => !available.has(provider.id))
      .map((provider) => provider.name);
    setDropped(missing);
    setSwitchedRegion(false);
  }, [services.selected, switchedRegion, view.providers]);

  const pickedIds = useMemo(
    () => new Set(services.selected.map((provider) => provider.id)),
    [services.selected],
  );
  // Track committed (post-save) services & region so `/top` and cache resets
  // run after DynamoDB writes land, never racing ahead of Server Actions.
  const committedKey = useMemo(
    () => `${committedRegion}:${services.committed.map((p) => p.id).join(',')}`,
    [committedRegion, services.committed],
  );
  const initialKey = useRef(committedKey);

  useEffect(() => {
    if (committedKey === initialKey.current) {
      return;
    }
    initialKey.current = committedKey;
    resetCaches();
    const controller = new AbortController();
    void readAs(
      fetch('/api/me/welcome/top', {
        credentials: 'same-origin',
        signal: controller.signal,
      }),
      NullableTopSchema,
    ).then((fresh) => {
      if (!controller.signal.aborted && fresh !== null) {
        onTop(fresh);
      }
    });
    return () => controller.abort();
  }, [committedKey, onTop, resetCaches]);

  const toggleOpen = useCallback(() => setOpen((value) => !value), []);
  const close = useCallback(() => {
    setOpen(false);
    changeButton.current?.focus();
  }, []);
  const onPick = useCallback(
    (code: string) => {
      if (code !== region) {
        setRegionFrom('account');
        setSwitchedRegion(true);
        setDropped([]);
      }
      choose(code, true);
      close();
    },
    [choose, close, region],
  );

  const countryName = regionName(region);
  const pickerTitle =
    view.providers.length === 0
      ? 'Popular where you are'
      : popularLabel(countryName, '');
  const regionOrigin =
    regionFrom === 'account'
      ? 'from your account'
      : 'from your browser’s language';
  const droppedNote =
    dropped.length > 0
      ? `${formatNames(dropped)} ${dropped.length > 1 ? 'aren’t' : 'isn’t'} offered in ${countryName}, so ${dropped.length > 1 ? 'they’re' : 'it’s'} left out.`
      : null;
  const count =
    pickedIds.size > 0
      ? fill(welcome.services.picked, { n: pickedIds.size })
      : welcome.services.none;
  const controls = open && CountryCombobox ? comboboxId : undefined;
  const picker = CountryCombobox ? (
    <CountryCombobox
      id={comboboxId}
      onClose={close}
      onPick={onPick}
      selected={region}
    />
  ) : (
    <ComboboxSkeleton />
  );

  const empty = (
    <div className="flex flex-col gap-5">
      <div
        className="flex flex-wrap items-center gap-3 rounded-14 bg-white/4 px-4 py-3.5"
        role="alert"
      >
        <Icon className="shrink-0 text-white/75" glyph={closeGlyph} size={16} />
        <p className="min-w-0 flex-1 text-body-sm text-white/80">
          {WELCOME_COPY.region.failed}
        </p>
        <Button onClick={retry} pending={retrying} size="sm" variant="tonal">
          {WELCOME_COPY.search.retry}
        </Button>
      </div>
      <ServiceGhostGrid />
    </div>
  );

  const loadingGrid = <ServiceGhostGrid />;

  const { height, width } = useViewportSize();
  const restingCount = serviceRestingCount(width, height);

  const changeLinkClass = `${HIT_Y[12]} relative cursor-pointer text-meta font-medium text-white/80 underline decoration-white/30 underline-offset-3 transition-colors hover:text-white`;

  const regionLine = `Services in ${countryName} · ${regionOrigin}`;

  return (
    <div className="relative h-full">
      <WelcomeScroll>
        <main className={CENTERED_WIDE_COLUMN}>
          <StepHead body={welcome.services.body} title={welcome.services.title}>
            <div className="max-w-full pt-2">
              <TopPill top={top} />
            </div>
          </StepHead>
          <ServicePicker
            count={count}
            empty={empty}
            loading={regionPending}
            loadingGrid={loadingGrid}
            maxRestingCount={SERVICE_MAX_SLOTS}
            onToggle={services.toggle}
            picked={pickedIds}
            providers={view.providers}
            restingCount={restingCount}
            slotClass={serviceSlotClass}
            title={pickerTitle}
          >
            <div className="flex flex-col gap-3.5">
              <div className="flex flex-wrap items-center gap-2 text-meta text-white/60">
                <span className="inline-flex min-w-0 items-center gap-2">
                  <Flag className="h-3.5 w-5 shrink-0" code={region} />
                  <span className="truncate" title={regionLine}>
                    {regionLine}
                  </span>
                </span>
                <button
                  aria-controls={controls}
                  aria-expanded={open}
                  className={changeLinkClass}
                  onClick={toggleOpen}
                  onFocus={combobox.preload}
                  onPointerEnter={combobox.preload}
                  ref={changeButton}
                  type="button"
                >
                  {WELCOME_COPY.region.change}
                </button>
              </div>
              {droppedNote ? (
                <p className="text-meta text-white/60" role="status">
                  {droppedNote}
                </p>
              ) : null}
              <AnimatePresence initial={false}>
                {open ? (
                  <FoldPresence key="picker">
                    <div className="pb-1">{picker}</div>
                  </FoldPresence>
                ) : null}
              </AnimatePresence>
            </div>
          </ServicePicker>
        </main>
      </WelcomeScroll>
    </div>
  );
}
