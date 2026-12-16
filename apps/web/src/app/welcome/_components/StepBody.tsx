'use client';

import type { AppWelcomeTop } from '@tvseri.es/schemas';

import { createLoader } from '@/lib/lazy/createLoader';
import { useLoader } from '@/lib/lazy/useLoader';
import type { useSelectedServices } from '@/lib/watchProviders/useSelectedServices';
import type { WelcomeStep } from '@/lib/welcome/flow';

import type { WelcomeView } from '../_lib/types';
import type { UsernameForm } from '../_lib/useUsernameForm';
import type { Art } from './Ground';
import Intro from './Intro';
import HistoryStepGhost from './skeleton/HistoryStepGhost';
import ServicesStep from './steps/ServicesStep';
import UsernameStep from './steps/UsernameStep';
import WatchedStep from './steps/WatchedStep';
import WatchingStep from './steps/WatchingStep';

/**
 * The last step carries the connections' panels (Plex, the services' cards):
 * its own chunk, fetched while the username step is up, so no other step
 * pays for it
 */
const historyStep = createLoader(() =>
  import('./steps/HistoryStep').then((module) => module.default),
);

type Props = Readonly<{
  onArt: (art: Art | null) => void;
  onStart: () => void;
  onSubmitUsername: () => void;
  onTop: (top: AppWelcomeTop | null) => void;
  services: ReturnType<typeof useSelectedServices>;
  step: WelcomeStep;
  top: AppWelcomeTop | null;
  username: UsernameForm;
  view: WelcomeView;
}>;

/** The page for the step the welcome is on */
export default function StepBody({
  onArt,
  onStart,
  onSubmitUsername,
  onTop,
  services,
  step,
  top,
  username,
  view,
}: Props) {
  const { welcome } = view;
  const [HistoryStep] = useLoader(
    historyStep,
    step === 'username' || step === 'history',
  );
  const hasServices = services.selected.length > 0;
  switch (step) {
    case 'intro':
      return <Intro onStart={onStart} top={top} welcome={welcome} />;
    case 'services':
      return (
        <ServicesStep onTop={onTop} services={services} top={top} view={view} />
      );
    case 'watching':
      return <WatchingStep onArt={onArt} welcome={welcome} />;
    case 'watched':
      return (
        <WatchedStep
          hasServices={hasServices}
          onArt={onArt}
          welcome={welcome}
        />
      );
    case 'username':
      return (
        <UsernameStep
          form={username}
          onSubmit={onSubmitUsername}
          welcome={welcome}
        />
      );
    case 'history':
      return HistoryStep === null ? (
        <HistoryStepGhost device={view.device} pulse />
      ) : (
        <HistoryStep
          connections={view.connections}
          device={view.device}
          picked={services.selected}
          siteUrl={view.siteUrl}
          welcome={welcome}
        />
      );
  }
}
