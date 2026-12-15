'use client';

import type { AppWelcomeTop } from '@tvseri.es/schemas';

import type { useSelectedServices } from '@/lib/watchProviders/useSelectedServices';
import type { WelcomeStep } from '@/lib/welcome/flow';

import type { WelcomeView } from '../_lib/types';
import type { UsernameForm } from '../_lib/useUsernameForm';
import type { Art } from './Ground';
import Intro from './Intro';
import HistoryStep from './steps/HistoryStep';
import ServicesStep from './steps/ServicesStep';
import UsernameStep from './steps/UsernameStep';
import WatchedStep from './steps/WatchedStep';
import WatchingStep from './steps/WatchingStep';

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
      return (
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
