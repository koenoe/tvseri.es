import { PULSE } from '@/components/ui/ghost/ghosts';
import cn from '@/lib/cn';

import { WELCOME_STAGE } from './layout';
import { StepIndicatorShell } from './StepIndicator';
import GridGhost from './skeleton/GridGhost';
import HistoryStepGhost from './skeleton/HistoryStepGhost';
import IntroGhost from './skeleton/IntroGhost';
import { FootGhost } from './skeleton/parts';
import ServicesGhost from './skeleton/ServicesGhost';
import UsernameGhost from './skeleton/UsernameGhost';
import TopBar, { LaterShell } from './TopBar';

const ROOT_CLASS = cn(
  'relative flex h-dvh items-center justify-center overflow-hidden',
  PULSE,
);

/** Each step's placeholder shows on its own step (`data-welcome-step`) */
const ON_STEP = {
  history: 'hidden h-full [html[data-welcome-step=history]_&]:block',
  intro:
    '[html[data-welcome-step=history]_&]:hidden [html[data-welcome-step=services]_&]:hidden [html[data-welcome-step=username]_&]:hidden [html[data-welcome-step=watched]_&]:hidden [html[data-welcome-step=watching]_&]:hidden',
  services: 'hidden h-full [html[data-welcome-step=services]_&]:block',
  username: 'hidden h-full [html[data-welcome-step=username]_&]:block',
  watched: 'hidden h-full [html[data-welcome-step=watched]_&]:block',
  watching: 'hidden h-full [html[data-welcome-step=watching]_&]:block',
} as const;

const INDICATOR = <StepIndicatorShell />;
const LATER = <LaterShell />;

/**
 * Step-aware static shell for `/welcome` (Cache Components): the pre-paint
 * script stamps `data-welcome-step` from `?step=` (`intro` after sign-up)
 * and the device, so every deep link and redirect paints its step's
 * placeholder on frame 0. The top bar is the page's own; each step's words
 * are drawn unseen in their own classes, so the placeholder wraps where the
 * page will and nothing moves when it arrives.
 */
export default function WelcomeSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading"
      className={ROOT_CLASS}
      role="status"
    >
      <TopBar indicator={INDICATOR} later={LATER} />
      <div className={WELCOME_STAGE}>
        <IntroGhost className={ON_STEP.intro} />
        <div className={ON_STEP.services}>
          <ServicesGhost />
        </div>
        <div className={ON_STEP.watching}>
          <GridGhost mode="watching" />
        </div>
        <div className={ON_STEP.watched}>
          <GridGhost mode="watched" />
        </div>
        <div className={ON_STEP.username}>
          <UsernameGhost />
        </div>
        <div className={ON_STEP.history}>
          <div className="relative h-full">
            <HistoryStepGhost />
            <FootGhost last />
          </div>
        </div>
      </div>
    </div>
  );
}
