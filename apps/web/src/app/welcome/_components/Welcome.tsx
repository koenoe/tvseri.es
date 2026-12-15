'use client';

import {
  type AppWelcomeTop,
  SETUP_PARTS,
  type SetupPart,
} from '@tvseri.es/schemas';
import { useRouter } from 'next/navigation';
import {
  type CSSProperties,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';

import { toPageColor } from '@/components/background/pageColor';
import PageSlide from '@/components/motion/PageSlide';
import useOnline from '@/components/ui/error/useOnline';
import { historyGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { showToast } from '@/components/ui/toast/showToast';
import { SAVE_FAILED } from '@/lib/actions/saveFailed';
import { useSelectedServices } from '@/lib/watchProviders/useSelectedServices';
import { dismissWelcome } from '@/lib/welcome/actions';
import { fill, SETUP_COPY, WELCOME_COPY } from '@/lib/welcome/copy';
import { primaryAction } from '@/lib/welcome/flow';
import { persistSetupHint } from '@/lib/welcome/setupHint';

import {
  isSeenState,
  isWatchingState,
  TilesProvider,
  useTiles,
} from '../_lib/TilesContext';
import type { WelcomeView } from '../_lib/types';
import useWelcomeUrl from '../_lib/useWelcomeUrl';
import ActionBar from './ActionBar';
import Ground, { type Art } from './Ground';
import Intro from './Intro';
import { WELCOME_STAGE } from './layout';
import StepIndicator from './StepIndicator';
import HistoryStep from './steps/HistoryStep';
import ServicesStep from './steps/ServicesStep';
import UsernameStep, { type UsernameBarState } from './steps/UsernameStep';
import WatchedStep from './steps/WatchedStep';
import WatchingStep from './steps/WatchingStep';
import TopBar from './TopBar';

const artOf = (top: AppWelcomeTop | null): Art | null =>
  top ? { color: top.backdropColor, image: top.backdrop } : null;

/** How a step moves the flow: back a step (none on the first), on a step */
export type StepNav = Readonly<{
  back: (() => void) | null;
  forward: () => void;
  last: boolean;
}>;

function WelcomeStage(view: WelcomeView) {
  const { welcome } = view;
  const steps = welcome.steps;
  const { go, next, step } = useWelcomeUrl(steps);
  const router = useRouter();
  const online = useOnline();
  const services = useSelectedServices(view.picked, { undo: false });
  const { known, removedAny, seenHere, states } = useTiles();
  const [savedProfile, setSavedProfile] = useState(view.saved);
  const [usernameConfirmed, setUsernameConfirmed] = useState(false);
  const [top, setTop] = useState(welcome.top);
  const [art, setArt] = useState<Art | null>(() => artOf(welcome.top));
  const [serverTop, setServerTop] = useState(welcome.top);
  if (welcome.top !== serverTop) {
    setServerTop(welcome.top);
    setTop(welcome.top);
    setArt(artOf(welcome.top));
  }
  const [usernameDisabled, setUsernameDisabled] = useState(false);
  const [dismissing, setDismissing] = useState(false);
  const [connectedCount, setConnectedCount] = useState(() => {
    if ('then' in view.connections) {
      return 0;
    }
    const streaming = Object.values(view.connections.services).filter(
      (entry) => entry?.status.connected,
    ).length;
    const plex = view.connections.plex?.connected ? 1 : 0;
    return streaming + plex;
  });
  const usernameSubmitRef = useRef<(() => void) | null>(null);

  const changeTop = useCallback((fresh: AppWelcomeTop | null) => {
    setTop(fresh);
    setArt(artOf(fresh));
  }, []);
  const updateSavedUsername = useCallback(
    (username: string, confirmed: boolean) => {
      setUsernameConfirmed(confirmed);
      setSavedProfile((current) => ({ ...current, username }));
    },
    [],
  );
  const confirmUsername = useCallback(() => setUsernameConfirmed(true), []);
  const syncUsernameBar = useCallback((bar: UsernameBarState) => {
    setUsernameDisabled(bar.disabled);
    usernameSubmitRef.current = bar.submit;
  }, []);

  const index = step === 'intro' ? -1 : steps.indexOf(step);
  // Derive travel direction (1 forward, -1 back) during render without an effect
  const [travel, setTravel] = useState({ direction: 1, index });
  if (travel.index !== index) {
    setTravel({ direction: index >= travel.index ? 1 : -1, index });
  }
  const direction =
    travel.index !== index
      ? index >= travel.index
        ? 1
        : -1
      : travel.direction;
  const last = index === steps.length - 1;
  const label = fill(WELCOME_COPY.actions.step, {
    n: index + 1,
    total: steps.length,
  });
  const indicator =
    index < 0 ? null : (
      <StepIndicator index={index} label={label} total={steps.length} />
    );
  const start = useCallback(() => {
    const first = steps[0];
    if (first) {
      go(first);
    }
  }, [go, steps]);
  const hasServices = services.selected.length > 0;

  const { seenCount, watchingCount } = useMemo(() => {
    let watching = 0;
    let seen = 0;
    for (const tile of known.values()) {
      const state = states.get(tile.seriesId) ?? tile.state;
      if (!seenHere.has(tile.seriesId) && isWatchingState(state)) {
        watching += 1;
      }
      if (isSeenState(state, seenHere.has(tile.seriesId))) {
        seen += 1;
      }
    }
    return { seenCount: seen, watchingCount: watching };
  }, [known, seenHere, states]);

  // Derive live setup status on leave so Home/Profile's frame-0 skeleton
  // mirrors the exact step the viewer just cleared or left open.
  const leave = useCallback(() => {
    if (!welcome.setup) {
      persistSetupHint(savedProfile.username, null);
      router.push(next);
      return;
    }
    const base = new Map(
      welcome.setup.bars.map((bar) => [bar.part, bar.done] as const),
    );
    const keepPrior = !removedAny;
    const live: Readonly<Record<SetupPart, boolean>> = {
      history: (base.get('history') ?? false) || connectedCount > 0,
      services: hasServices,
      username: (base.get('username') ?? false) || usernameConfirmed,
      watched: seenCount > 0 || (keepPrior && (base.get('watched') ?? false)),
      watching:
        watchingCount > 0 || (keepPrior && (base.get('watching') ?? false)),
    };
    const nextOpen = SETUP_PARTS.find((part) => !live[part]);
    if (!nextOpen) {
      persistSetupHint(savedProfile.username, null);
    } else {
      const done = SETUP_PARTS.filter((part) => live[part]).length;
      persistSetupHint(savedProfile.username, {
        count: fill(SETUP_COPY.count, { done, total: SETUP_PARTS.length }),
        next: nextOpen,
      });
    }
    router.push(next);
  }, [
    connectedCount,
    hasServices,
    next,
    removedAny,
    router,
    savedProfile.username,
    seenCount,
    usernameConfirmed,
    watchingCount,
    welcome.setup,
  ]);

  const finishWithoutConnecting = useCallback(() => {
    setDismissing(true);
    void dismissWelcome()
      .catch(() => null)
      .then((result) => {
        if (!result?.ok) {
          setDismissing(false);
          showToast({
            title: SAVE_FAILED,
            tone: 'error',
          });
          return;
        }
        persistSetupHint(savedProfile.username, null);
        router.push(next);
      });
  }, [next, router, savedProfile.username]);

  const nav = useMemo<StepNav>(() => {
    const prevStep = index > 0 ? steps[index - 1] : undefined;
    const nextStep = !last ? steps[index + 1] : undefined;
    return {
      back: prevStep ? () => go(prevStep) : null,
      forward: nextStep ? () => go(nextStep) : leave,
      last,
    };
  }, [go, index, last, leave, steps]);

  const actionCount =
    step === 'services'
      ? services.selected.length
      : step === 'watching'
        ? watchingCount
        : step === 'watched'
          ? seenCount
          : step === 'history'
            ? connectedCount
            : 0;

  const actionLabel =
    step === 'intro'
      ? ''
      : primaryAction({ count: actionCount, last: nav.last, step });

  const handlePrimary = useCallback(() => {
    if (step === 'username') {
      usernameSubmitRef.current?.();
      return;
    }
    nav.forward();
  }, [nav, step]);

  let body: React.ReactNode;
  switch (step) {
    case 'intro':
      body = <Intro onStart={start} top={top} welcome={welcome} />;
      break;
    case 'services':
      body = (
        <ServicesStep
          onTop={changeTop}
          services={services}
          top={top}
          view={view}
        />
      );
      break;
    case 'watching':
      body = <WatchingStep onArt={setArt} welcome={welcome} />;
      break;
    case 'watched':
      body = (
        <WatchedStep
          hasServices={hasServices}
          onArt={setArt}
          welcome={welcome}
        />
      );
      break;
    case 'username':
      body = (
        <UsernameStep
          nav={nav}
          onBarChange={syncUsernameBar}
          onUsernameChange={updateSavedUsername}
          onUsernameConfirmed={confirmUsername}
          saved={savedProfile}
          welcome={welcome}
        />
      );
      break;
    case 'history':
      body = (
        <HistoryStep
          connections={view.connections}
          device={view.device}
          onConnectedCount={setConnectedCount}
          picked={services.selected}
          siteUrl={view.siteUrl}
          welcome={welcome}
        />
      );
      break;
  }

  const isIntro = step === 'intro';
  const showOfflineBanner = !isIntro && !online;
  const actionDisabled = step === 'username' && usernameDisabled;
  const pageColor = toPageColor(art?.color ?? undefined);
  const pageStyle = {
    '--color-page': pageColor,
  } as CSSProperties;
  const showFinishQuietly = step === 'history' && connectedCount === 0;
  return (
    <div
      className="relative isolate flex h-dvh items-center justify-center overflow-hidden"
      style={pageStyle}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20 bg-(--color-page)"
      />
      <Ground art={art} sharp={isIntro} />
      <TopBar indicator={indicator} onLater={last ? null : leave} />
      <div className={WELCOME_STAGE}>
        <div className="relative flex h-full flex-col overflow-hidden">
          {showOfflineBanner ? (
            <div
              className="z-10 flex shrink-0 justify-center px-gutter pt-16 md:pt-20"
              role="status"
            >
              <div className="inline-flex max-w-[min(560px,100%)] items-center gap-2 rounded-14 bg-ground-deep/90 px-3.5 py-2 text-caption text-white/80 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] backdrop-blur-md sm:rounded-full">
                <Icon
                  className="shrink-0 text-white/60"
                  glyph={historyGlyph}
                  size={14}
                />
                <span>{welcome.actions.offline}</span>
              </div>
            </div>
          ) : null}
          <div className="min-h-0 flex-1 overflow-hidden">
            <PageSlide className="h-full" direction={direction} pageKey={step}>
              {body}
            </PageSlide>
          </div>
        </div>
        {!isIntro ? (
          <ActionBar
            disabled={actionDisabled}
            label={actionLabel}
            last={nav.last}
            onBack={nav.back}
            onPrimary={handlePrimary}
            onQuiet={showFinishQuietly ? finishWithoutConnecting : null}
            quietDisabled={dismissing}
            quietLabel={
              showFinishQuietly
                ? WELCOME_COPY.actions.finishWithoutConnecting
                : undefined
            }
          />
        ) : null}
      </div>
    </div>
  );
}

/**
 * The welcome after sign-up: the opening, then the five steps, one at a
 * time, each saving as it goes (Skip keeps what's saved). The step lives in
 * the URL, so Back and a refresh keep it. Done and Set up later land on
 * `?next=` (Home): a client navigation, so it renders fresh with the picks.
 */
export default function Welcome(view: WelcomeView) {
  const scope = {
    region: view.region,
    services: view.picked.map((provider) => provider.id),
  };
  return (
    <TilesProvider scope={scope}>
      <WelcomeStage {...view} />
    </TilesProvider>
  );
}
