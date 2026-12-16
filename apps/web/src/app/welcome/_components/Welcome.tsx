'use client';

import { useCallback, useMemo } from 'react';

import SetupHint from '@/components/setup/SetupHint';
import { useSelectedServices } from '@/lib/watchProviders/useSelectedServices';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';
import { primaryAction } from '@/lib/welcome/flow';
import { setupHintOf } from '@/lib/welcome/setupHint';

import { TilesProvider } from '../_lib/TilesContext';
import type { WelcomeView } from '../_lib/types';
import useFinish from '../_lib/useFinish';
import usePickedCounts from '../_lib/usePickedCounts';
import useStageArt from '../_lib/useStageArt';
import useStepNav from '../_lib/useStepNav';
import useTravel from '../_lib/useTravel';
import useUsernameForm, { USERNAME_FORM } from '../_lib/useUsernameForm';
import useWelcomeUrl from '../_lib/useWelcomeUrl';
import ActionBar, { type PrimaryAction, type QuietAction } from './ActionBar';
import StepBody from './StepBody';
import StepIndicator from './StepIndicator';
import { StepArrival } from './StepTitle';
import TopBar, { LaterButton } from './TopBar';
import WelcomeFrame from './WelcomeFrame';

const SUBMIT_USERNAME: PrimaryAction = { form: USERNAME_FORM };

function WelcomeStage(view: WelcomeView) {
  const { welcome } = view;
  const steps = welcome.steps;
  const { go, next, step } = useWelcomeUrl(steps);
  const services = useSelectedServices(view.picked, { undo: false });
  const picked = usePickedCounts();
  const username = useUsernameForm(view.saved, welcome.username);
  const { art, changeTop, setArt, top } = useStageArt(welcome.top);
  const { dismiss, dismissing, leave } = useFinish(next);

  const { back, forward, index, last, start } = useStepNav({
    go,
    leave,
    pending: username.pending,
    step,
    steps,
  });
  const direction = useTravel(index);

  // Bring in your history is the server's: a sync or Plex connected (a
  // connect refreshes the page), or setup closed for good
  const counts: Readonly<Record<string, number>> = {
    history: view.historyDone ? 1 : 0,
    services: services.selected.length,
    watched: picked.watched,
    watching: picked.watching,
  };
  const label =
    step === 'intro'
      ? ''
      : primaryAction({ count: counts[step] ?? 0, last, step });
  const indicatorLabel = fill(WELCOME_COPY.actions.step, {
    n: index + 1,
    total: steps.length,
  });
  const indicator =
    index < 0 ? null : (
      <StepIndicator
        index={index}
        label={indicatorLabel}
        total={steps.length}
      />
    );
  const quiet: QuietAction | null =
    step === 'history' && !view.historyDone
      ? {
          busy: dismissing,
          label: WELCOME_COPY.actions.finishWithoutConnecting,
          onClick: dismiss,
        }
      : null;
  const isUsername = step === 'username';
  const { submit } = username;
  const submitUsername = useCallback(() => submit(forward), [forward, submit]);
  const hint = useMemo(() => setupHintOf(welcome.setup), [welcome.setup]);

  const bar =
    step === 'intro' ? null : (
      <ActionBar
        disabled={isUsername && username.blocked}
        label={label}
        last={last}
        offline={welcome.actions.offline}
        onBack={back}
        primary={isUsername ? SUBMIT_USERNAME : forward}
        quiet={quiet}
      />
    );
  const later = last ? null : <LaterButton onLater={leave} />;
  const topBar = <TopBar indicator={indicator} later={later} />;
  return (
    <>
      {/* Outside the slide: a step change must not write the load's answer again */}
      <SetupHint setup={hint} />
      <WelcomeFrame
        art={art}
        bar={bar}
        direction={direction}
        isIntro={step === 'intro'}
        pageKey={step}
        topBar={topBar}
      >
        <StepBody
          onArt={setArt}
          onStart={start}
          onSubmitUsername={submitUsername}
          onTop={changeTop}
          services={services}
          step={step}
          top={top}
          username={username}
          view={view}
        />
      </WelcomeFrame>
    </>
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
      <StepArrival>
        <WelcomeStage {...view} />
      </StepArrival>
    </TilesProvider>
  );
}
