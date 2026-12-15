'use client';

import type { AppWelcomeTop, SetupPart } from '@tvseri.es/schemas';
import { useRouter } from 'next/navigation';
import { type CSSProperties, useCallback, useMemo, useState } from 'react';

import { toPageColor } from '@/components/background/pageColor';
import PageSlide from '@/components/motion/PageSlide';
import useOnline from '@/components/ui/error/useOnline';
import { historyGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { useSelectedServices } from '@/lib/watchProviders/useSelectedServices';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';
import { persistSetupHint, setupHintOf } from '@/lib/welcome/setupHint';

import { TilesProvider } from '../_lib/TilesContext';
import type { WelcomeView } from '../_lib/types';
import useWelcomeUrl from '../_lib/useWelcomeUrl';
import Ground, { type Art } from './Ground';
import Intro from './Intro';
import StepIndicator from './StepIndicator';
import HistoryStep from './steps/HistoryStep';
import ServicesStep from './steps/ServicesStep';
import UsernameStep from './steps/UsernameStep';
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

/**
 * The welcome after sign-up: the opening, then the five steps, one at a
 * time, each saving as it goes (Skip keeps what's saved). The step lives in
 * the URL, so Back and a refresh keep it. Done and Set up later land on
 * `?next=` (Home): a client navigation, so it renders fresh with the picks.
 */
export default function Welcome(view: WelcomeView) {
  const { welcome } = view;
  const steps = welcome.steps;
  const { go, next, step } = useWelcomeUrl(steps);
  const router = useRouter();
  const online = useOnline();
  const services = useSelectedServices(view.picked, { undo: false });
  const [savedProfile, setSavedProfile] = useState(view.saved);
  const [top, setTop] = useState(welcome.top);
  const [art, setArt] = useState<Art | null>(() => artOf(welcome.top));

  const leave = useCallback(() => {
    persistSetupHint(savedProfile.username, setupHintOf(welcome.setup));
    router.push(next);
  }, [next, router, savedProfile.username, welcome.setup]);
  const changeTop = useCallback((fresh: AppWelcomeTop | null) => {
    setTop(fresh);
    setArt(artOf(fresh));
  }, []);
  const updateSavedUsername = useCallback((username: string) => {
    setSavedProfile((current) => ({ ...current, username }));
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
  const nav = useMemo<StepNav>(
    () => ({
      back: index > 0 ? () => go(steps[index - 1] as SetupPart) : null,
      forward: last ? leave : () => go(steps[index + 1] as SetupPart),
      last,
    }),
    [go, index, last, leave, steps],
  );
  const label = fill(WELCOME_COPY.actions.step, {
    n: index + 1,
    total: steps.length,
  });
  const indicator =
    index < 0 ? null : (
      <StepIndicator index={index} label={label} total={steps.length} />
    );
  const start = useCallback(() => go(steps[0] as SetupPart), [go, steps]);
  const hasServices = services.selected.length > 0;

  let body: React.ReactNode;
  switch (step) {
    case 'intro':
      body = <Intro onStart={start} top={top} welcome={welcome} />;
      break;
    case 'services':
      body = (
        <ServicesStep
          nav={nav}
          onTop={changeTop}
          services={services}
          top={top}
          view={view}
        />
      );
      break;
    case 'watching':
      body = <WatchingStep nav={nav} onArt={setArt} welcome={welcome} />;
      break;
    case 'watched':
      body = (
        <WatchedStep
          hasServices={hasServices}
          nav={nav}
          onArt={setArt}
          welcome={welcome}
        />
      );
      break;
    case 'username':
      body = (
        <UsernameStep
          nav={nav}
          onUsernameChange={updateSavedUsername}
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
          nav={nav}
          picked={services.selected}
          welcome={welcome}
        />
      );
      break;
  }

  const isIntro = step === 'intro';
  const pageColor = toPageColor(art?.color ?? undefined);
  const pageStyle = {
    '--color-page': pageColor,
  } as CSSProperties;
  return (
    <TilesProvider>
      <div className="relative isolate h-dvh overflow-hidden" style={pageStyle}>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-20 bg-(--color-page) transition-colors duration-500"
        />
        <Ground art={art} sharp={isIntro} />
        <TopBar indicator={indicator} onLater={last ? null : leave} />
        {!isIntro && !online ? (
          <div
            className="pointer-events-none fixed inset-x-0 top-[76px] z-20 flex justify-center px-4"
            role="status"
          >
            <div className="pointer-events-auto inline-flex max-w-[min(560px,100%)] items-center gap-2 rounded-full bg-[rgb(15_20_20/0.86)] px-3.5 py-2 text-caption text-white/85 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] backdrop-blur-md">
              <Icon
                className="shrink-0 text-white/70"
                glyph={historyGlyph}
                size={14}
              />
              <span>
                You’re offline. Keep going: your picks stay here and save when
                you’re back.
              </span>
            </div>
          </div>
        ) : null}
        <div className="relative h-full overflow-hidden">
          <PageSlide className="h-full" direction={direction} pageKey={step}>
            {body}
          </PageSlide>
        </div>
      </div>
    </TilesProvider>
  );
}
