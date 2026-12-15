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
import ServicePicker from '@/components/services/ServicePicker';
import Button from '@/components/ui/button/Button';
import { HIT_Y } from '@/components/ui/button/hitArea';
import { readAs } from '@/lib/api/readAs';
import { createLoader } from '@/lib/lazy/createLoader';
import { useLoader } from '@/lib/lazy/useLoader';
import useRouteRefresh from '@/lib/navigation/useRouteRefresh';
import { useSavedRegion } from '@/lib/region/useSavedRegion';
import { popularLabel } from '@/lib/watchProviders/popular';
import type { useSelectedServices } from '@/lib/watchProviders/useSelectedServices';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';
import { primaryAction } from '@/lib/welcome/flow';

import type { WelcomeView } from '../../_lib/types';
import { forgetSeriesCards } from '../../_lib/useSeriesCard';
import { forgetSuggestions } from '../../_lib/useSuggestions';
import ActionBar from '../ActionBar';
import { CENTERED_SCROLL_PANE, CENTERED_WIDE_COLUMN } from '../layout';
import StepHead from '../StepHead';
import TopPill from '../TopPill';
import type { StepNav } from '../Welcome';

const NullableTopSchema = v.nullable(AppWelcomeTopSchema);

const combobox = createLoader(() =>
  import('@/components/services/CountryCombobox').then(
    (module) => module.default,
  ),
);

type Props = Readonly<{
  nav: StepNav;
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
export default function ServicesStep({
  nav,
  onTop,
  services,
  top,
  view,
}: Props) {
  const { welcome } = view;
  const { choose, region } = useSavedRegion(view.region);
  const [open, setOpen] = useState(false);
  const changeButton = useRef<HTMLButtonElement>(null);
  const comboboxId = useId();
  const [CountryCombobox] = useLoader(combobox, open);
  const [retrying, retry] = useRouteRefresh();

  const pickedIds = useMemo(
    () => new Set(services.selected.map((provider) => provider.id)),
    [services.selected],
  );
  const selectionKey = useMemo(
    () => `${region}:${services.selected.map((p) => p.id).join(',')}`,
    [region, services.selected],
  );
  const initialKey = useRef(selectionKey);

  useEffect(() => {
    if (selectionKey === initialKey.current) {
      return;
    }
    initialKey.current = selectionKey;
    forgetSuggestions();
    forgetSeriesCards();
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
  }, [onTop, selectionKey]);

  const toggleOpen = useCallback(() => setOpen((value) => !value), []);
  const close = useCallback(() => {
    setOpen(false);
    changeButton.current?.focus();
  }, []);
  const onPick = useCallback(
    (code: string) => {
      choose(code, true);
      close();
    },
    [choose, close],
  );

  const countryName = regionName(region);
  const pickerTitle = popularLabel(countryName, '');
  const count =
    pickedIds.size > 0
      ? fill(welcome.services.picked, { n: pickedIds.size })
      : welcome.services.none;
  const controls = open && CountryCombobox ? comboboxId : undefined;
  const actionLabel = primaryAction({
    count: pickedIds.size,
    last: nav.last,
    step: 'services',
  });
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
    <div
      className="flex flex-wrap items-center justify-between gap-4 rounded-14 bg-white/4 px-4 py-3.5"
      role="alert"
    >
      <p className="text-body-sm text-white/80">{WELCOME_COPY.region.failed}</p>
      <Button onClick={retry} pending={retrying} size="sm" variant="tonal">
        {WELCOME_COPY.search.retry}
      </Button>
    </div>
  );

  const changeLinkClass = `${HIT_Y[12]} relative cursor-pointer text-meta font-medium text-white/80 underline decoration-white/30 underline-offset-3 transition-colors hover:text-white`;

  return (
    <div className="relative h-full">
      <div className={CENTERED_SCROLL_PANE}>
        <main className={CENTERED_WIDE_COLUMN}>
          <StepHead body={welcome.services.body} title={welcome.services.title}>
            <div className="pt-1">
              <TopPill top={top} />
            </div>
          </StepHead>
          <ServicePicker
            count={count}
            empty={empty}
            onToggle={services.toggle}
            picked={pickedIds}
            providers={view.providers}
            title={pickerTitle}
          >
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2 text-meta text-white/60">
                <span className="inline-flex min-w-0 items-center gap-2">
                  <Flag className="h-3.5 w-5" code={region} />
                  <span className="truncate">{`Services in ${countryName}`}</span>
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
      </div>
      <ActionBar
        label={actionLabel}
        last={nav.last}
        onBack={nav.back}
        onPrimary={nav.forward}
      />
    </div>
  );
}
