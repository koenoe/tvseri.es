import { PULSE } from '@/components/ui/ghost/ghosts';
import Logo from '@/components/ui/Logo';
import cn from '@/lib/cn';
import { SETTINGS_COLUMN, TOP_BAR, WELCOME_STAGE } from './layout';
import GridGhost from './skeleton/GridGhost';
import IntroGhost from './skeleton/IntroGhost';
import { FootGhost, HeadGhost } from './skeleton/parts';
import ServicesGhost from './skeleton/ServicesGhost';
import UsernameGhost from './skeleton/UsernameGhost';
import HistoryGhost from './steps/HistoryGhost';
import WelcomeScroll from './WelcomeScroll';

const DOT_STEPS = [
  'services',
  'watching',
  'watched',
  'username',
  'history',
] as const;

const DOT_ACTIVE_SELECTOR: Readonly<
  Record<(typeof DOT_STEPS)[number], string>
> = {
  history:
    '[html[data-welcome-step=history]_&]:w-4 [html[data-welcome-step=history]_&]:md:w-[26px] [html[data-welcome-step=history]_&]:bg-white',
  services:
    '[html[data-welcome-step=services]_&]:w-4 [html[data-welcome-step=services]_&]:md:w-[26px] [html[data-welcome-step=services]_&]:bg-white',
  username:
    '[html[data-welcome-step=username]_&]:w-4 [html[data-welcome-step=username]_&]:md:w-[26px] [html[data-welcome-step=username]_&]:bg-white',
  watched:
    '[html[data-welcome-step=watched]_&]:w-4 [html[data-welcome-step=watched]_&]:md:w-[26px] [html[data-welcome-step=watched]_&]:bg-white',
  watching:
    '[html[data-welcome-step=watching]_&]:w-4 [html[data-welcome-step=watching]_&]:md:w-[26px] [html[data-welcome-step=watching]_&]:bg-white',
};

const ROOT_CLASS = cn(
  'relative flex h-dvh items-center justify-center overflow-hidden',
  PULSE,
);

/**
 * Step-aware static shell for `/welcome` (Cache Components): the pre-paint
 * script stamps `data-welcome-step` from `?step=` (`intro` after sign-up),
 * so every deep link and redirect paints its step's placeholder on frame 0.
 */
export default function WelcomeSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className={ROOT_CLASS}>
      <div className={TOP_BAR}>
        <Logo className="max-md:h-5 max-md:w-[103.4px]" size={24} />
        <div className="hidden h-6 items-center justify-self-center rounded-full bg-white/5 px-2.5 md:h-7 md:px-3 [html[data-welcome-step=history]_&]:inline-flex [html[data-welcome-step=services]_&]:inline-flex [html[data-welcome-step=username]_&]:inline-flex [html[data-welcome-step=watched]_&]:inline-flex [html[data-welcome-step=watching]_&]:inline-flex">
          <span className="flex items-center gap-1.5 md:gap-1">
            {DOT_STEPS.map((step) => (
              <span
                className={cn(
                  'block h-1.5 w-1.5 rounded-full bg-white/20 md:h-1 md:w-[18px]',
                  DOT_ACTIVE_SELECTOR[step],
                )}
                key={step}
              />
            ))}
          </span>
        </div>
        <span />
      </div>
      <div className={WELCOME_STAGE}>
        <div className="mx-auto flex h-full w-full max-w-page flex-col justify-end px-gutter pt-20 pb-20 md:pt-24 md:pb-28 [html[data-welcome-step=history]_&]:hidden [html[data-welcome-step=services]_&]:hidden [html[data-welcome-step=username]_&]:hidden [html[data-welcome-step=watched]_&]:hidden [html[data-welcome-step=watching]_&]:hidden">
          <IntroGhost />
        </div>
        <div className="hidden h-full [html[data-welcome-step=services]_&]:block">
          <ServicesGhost />
        </div>
        <div className="hidden h-full [html[data-welcome-step=watching]_&]:block">
          <GridGhost subline />
        </div>
        <div className="hidden h-full [html[data-welcome-step=watched]_&]:block">
          <GridGhost withTabs />
        </div>
        <div className="hidden h-full [html[data-welcome-step=username]_&]:block">
          <UsernameGhost />
        </div>
        <div className="hidden h-full [html[data-welcome-step=history]_&]:block">
          <div className="relative h-full">
            <WelcomeScroll>
              <div className={SETTINGS_COLUMN}>
                <HeadGhost bodyLines={2} titleWidth="w-[min(380px,76vw)]" />
                <HistoryGhost />
              </div>
            </WelcomeScroll>
            <FootGhost last />
          </div>
        </div>
      </div>
    </div>
  );
}
