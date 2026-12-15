import { POPULAR_GRID_CLASS } from '@/components/services/PopularCard';
import { CARD_PAD, CARD_SURFACE } from '@/components/ui/card/cardStyles';
import { PULSE, TextLine } from '@/components/ui/ghost/ghosts';
import Logo from '@/components/ui/Logo';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';

import {
  CENTERED_WIDE_COLUMN,
  HEAD,
  NARROW_COLUMN,
  TOP_BAR,
  WIDE_COLUMN,
} from './layout';

const SERVICE_GHOSTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as const;
const POSTER_GHOSTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;
const RAIL_GHOSTS = [0, 1, 2, 3, 4, 5] as const;
const HISTORY_GHOSTS = [0, 1, 2] as const;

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
    '[html[data-welcome-step=history]_&]:w-5 [html[data-welcome-step=history]_&]:bg-white',
  services:
    '[html[data-welcome-step=services]_&]:w-5 [html[data-welcome-step=services]_&]:bg-white',
  username:
    '[html[data-welcome-step=username]_&]:w-5 [html[data-welcome-step=username]_&]:bg-white',
  watched:
    '[html[data-welcome-step=watched]_&]:w-5 [html[data-welcome-step=watched]_&]:bg-white',
  watching:
    '[html[data-welcome-step=watching]_&]:w-5 [html[data-welcome-step=watching]_&]:bg-white',
};

const POSTER_GRID =
  'grid grid-cols-3 gap-3 md:grid-cols-4 md:gap-4 lg:grid-cols-6';

function HeadGhost({ pill = false }: Readonly<{ pill?: boolean }>) {
  return (
    <div className={HEAD}>
      <TextLine
        bar="h-8 md:h-11"
        className="h-12 md:h-16"
        width="w-[min(420px,80%)]"
      />
      <TextLine className="h-6 md:h-7" width="w-[min(360px,70%)]" />
      {pill ? (
        <span className={`mt-1 h-6 w-52 rounded-full ${GHOST_FILL}`} />
      ) : null}
    </div>
  );
}

function FootGhost({ withBack = true }: Readonly<{ withBack?: boolean }>) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-4 bottom-[max(16px,env(safe-area-inset-bottom))] z-20 flex items-center justify-between gap-2 pt-3 md:inset-x-auto md:right-8 md:bottom-6 md:justify-end"
    >
      {withBack ? (
        <span className={`h-12 w-24 rounded-full ${GHOST_FILL}`} />
      ) : (
        <span className="md:hidden" />
      )}
      <span className={`h-12 w-[176px] rounded-full ${GHOST_FILL}`} />
    </div>
  );
}

function GridSkeletonBody({
  withTabs = false,
}: Readonly<{ withTabs?: boolean }>) {
  return (
    <div className={WIDE_COLUMN}>
      <HeadGhost />
      <div className="flex flex-col items-center gap-4">
        <span
          className={`h-12 w-full max-w-[560px] rounded-full ${GHOST_FILL}`}
        />
        {withTabs ? (
          <div className="flex w-full justify-center md:justify-start">
            <span className={`h-10 w-72 rounded-full ${GHOST_FILL}`} />
          </div>
        ) : null}
      </div>
      <div className={POSTER_GRID}>
        {POSTER_GHOSTS.map((key) => (
          <div className="flex flex-col gap-2" key={key}>
            <span className={`aspect-2/3 rounded-12 ${GHOST_FILL}`} />
            <span className={`h-4 w-3/4 rounded-4 ${GHOST_FILL}`} />
          </div>
        ))}
      </div>
      <FootGhost />
    </div>
  );
}

/**
 * Step-aware static shell for `/welcome` (Cache Components): the root
 * pre-paint script (`htmlHints.ts`) stamps `data-welcome-step` from `?step=`
 * (defaulting to `intro` after sign-up redirects), so every deep link and
 * redirect paints the exact step's layout skeleton on frame 0 with zero jump.
 */
export default function WelcomeSkeleton() {
  const cardSurface = cn(CARD_SURFACE, CARD_PAD);

  return (
    <div
      aria-busy="true"
      aria-label="Loading"
      className={cn('relative h-dvh overflow-hidden', PULSE)}
    >
      <div className={TOP_BAR}>
        <Logo className="max-md:h-5 max-md:w-[103.4px]" size={24} />
        <div className="hidden justify-self-center [html[data-welcome-step=services]_&]:inline-flex [html[data-welcome-step=watching]_&]:inline-flex [html[data-welcome-step=watched]_&]:inline-flex [html[data-welcome-step=username]_&]:inline-flex [html[data-welcome-step=history]_&]:inline-flex h-6 items-center gap-1.5 rounded-full bg-white/5 px-2.5 shadow-[inset_0_0.5px_0.5px_0_rgb(255_255_255/0.06),inset_0_0_0_1px_rgb(255_255_255/0.08)] md:h-7 md:gap-1 md:px-3">
          {DOT_STEPS.map((step) => (
            <span
              className={cn(
                'block h-1.5 w-1.5 rounded-full bg-white/25',
                DOT_ACTIVE_SELECTOR[step],
              )}
              key={step}
            />
          ))}
        </div>
        <span />
      </div>

      {/* Default / Intro (redirect after login or `/welcome` with no `?step=`) */}
      <div className="flex h-full w-full flex-col justify-end px-4 pt-16 pb-16 md:px-8 md:pt-20 md:pb-24 [html[data-welcome-step=services]_&]:hidden [html[data-welcome-step=watching]_&]:hidden [html[data-welcome-step=watched]_&]:hidden [html[data-welcome-step=username]_&]:hidden [html[data-welcome-step=history]_&]:hidden">
        <div className="flex max-w-[600px] flex-col items-start gap-4">
          <span className={`h-6 w-48 rounded-full ${GHOST_FILL}`} />
          <TextLine
            bar="h-10 md:h-14"
            className="h-12 md:h-16"
            width="w-[min(280px,70%)]"
          />
          <div className="flex w-full max-w-[520px] flex-col gap-2">
            <span className={`h-4 w-full rounded-4 ${GHOST_FILL}`} />
            <span className={`h-4 w-4/5 rounded-4 ${GHOST_FILL}`} />
          </div>
          <span className={`mt-2 h-12 w-40 rounded-full ${GHOST_FILL}`} />
        </div>
      </div>

      {/* Step 1: Services */}
      <div className="hidden h-full [html[data-welcome-step=services]_&]:block">
        <div className={CENTERED_WIDE_COLUMN}>
          <HeadGhost pill />
          <div className={cn(cardSurface, 'flex flex-col gap-5')}>
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <span className={`h-5 w-48 rounded-4 ${GHOST_FILL}`} />
                <span className={`h-4 w-20 rounded-4 ${GHOST_FILL}`} />
              </div>
              <span className={`h-4 w-56 rounded-4 ${GHOST_FILL}`} />
            </div>
            <div className={POPULAR_GRID_CLASS}>
              {SERVICE_GHOSTS.map((key) => (
                <span
                  className="flex flex-col items-center gap-2.5 rounded-16 bg-white/4 px-2 py-4 max-md:[&:nth-child(n+7)]:hidden"
                  key={key}
                >
                  <span className={`size-14 rounded-12 ${GHOST_FILL}`} />
                  <span className={`h-3 w-14 rounded-4 ${GHOST_FILL}`} />
                </span>
              ))}
            </div>
          </div>
          <FootGhost withBack={false} />
        </div>
      </div>

      {/* Step 2: Watching */}
      <div className="hidden h-full [html[data-welcome-step=watching]_&]:block">
        <GridSkeletonBody />
      </div>

      {/* Step 3: Watched */}
      <div className="hidden h-full [html[data-welcome-step=watched]_&]:block">
        <GridSkeletonBody withTabs />
      </div>

      {/* Step 4: Username */}
      <div className="hidden h-full [html[data-welcome-step=username]_&]:block">
        <div className={NARROW_COLUMN}>
          <HeadGhost />
          <div className={cn(cardSurface, 'flex flex-col gap-3')}>
            <span className={`h-12 w-full rounded-10 ${GHOST_FILL}`} />
            <span className={`h-4 w-56 rounded-4 ${GHOST_FILL}`} />
            <div className="flex items-center gap-3 pt-1">
              <span className={`h-8 w-28 rounded-full ${GHOST_FILL}`} />
              <span className={`h-4 w-48 rounded-4 ${GHOST_FILL}`} />
            </div>
          </div>
          <div className={cn(cardSurface, 'flex flex-col gap-3')}>
            <span className={`h-5 w-32 rounded-4 ${GHOST_FILL}`} />
            <span className={`h-4 w-44 rounded-4 ${GHOST_FILL}`} />
            <div className="flex gap-2.5 overflow-hidden">
              {RAIL_GHOSTS.map((key) => (
                <span
                  className={`aspect-2/3 w-16 shrink-0 rounded-8 ${GHOST_FILL}`}
                  key={key}
                />
              ))}
            </div>
          </div>
          <FootGhost />
        </div>
      </div>

      {/* Step 5: History */}
      <div className="hidden h-full [html[data-welcome-step=history]_&]:block">
        <div className={NARROW_COLUMN}>
          <HeadGhost />
          <div className="flex flex-col gap-3">
            {HISTORY_GHOSTS.map((key) => (
              <div
                className={cn(cardSurface, 'flex items-center gap-4')}
                key={key}
              >
                <span className={`size-12 shrink-0 rounded-12 ${GHOST_FILL}`} />
                <div className="flex flex-1 flex-col gap-2">
                  <span className={`h-5 w-32 rounded-4 ${GHOST_FILL}`} />
                  <span className={`h-4 w-24 rounded-4 ${GHOST_FILL}`} />
                </div>
                <span className={`h-9 w-20 rounded-full ${GHOST_FILL}`} />
              </div>
            ))}
          </div>
          <FootGhost />
        </div>
      </div>
    </div>
  );
}
