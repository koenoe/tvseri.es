import { APP_CARD_CLASS } from '@/components/connections/AppCard';
import {
  APP_TOGGLE_CLASS,
  GROUP_NOTE_CLASS,
} from '@/components/connections/layout';
import {
  POPULAR_CARD_CLASS,
  POPULAR_FILTER_CLASS,
  POPULAR_GRID_CLASS,
  POPULAR_HEAD_CLASS,
  POPULAR_MORE_CLASS,
  POPULAR_TITLE_CLASS,
} from '@/components/services/PopularCard';
import { CARD_PAD } from '@/components/ui/card/cardStyles';
import InputShell from '@/components/ui/field/InputShell';
import { ButtonFace, FLAT, PULSE } from '@/components/ui/ghost/ghosts';
import { arrowLeftGlyph, arrowRightGlyph } from '@/components/ui/icon/glyphs';
import Logo from '@/components/ui/Logo';
import { GHOST_FILL, GHOST_FILL_OVER } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { WELCOME_COPY } from '@/lib/welcome/copy';

import {
  CENTERED_WIDE_COLUMN,
  HEAD,
  NARROW_COLUMN,
  SETTINGS_COLUMN,
  TOP_BAR,
  WELCOME_POSTER_GRID,
  WELCOME_STAGE,
  WIDE_COLUMN,
} from './layout';
import {
  HISTORY_MORE_CLASS,
  HISTORY_SLOT_INDICES,
  historySlotClass,
  POSTER_SLOT_INDICES,
  posterSlotClass,
  SERVICE_SLOT_INDICES,
  serviceSlotClass,
} from './viewportFit';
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

const CARD_GHOST = cn('rounded-16', GHOST_FILL, CARD_PAD, 'md:p-7');
const BAR = cn('block rounded-4', GHOST_FILL);
const BAR_OVER = cn('block rounded-4', GHOST_FILL_OVER);

function HeadGhost({
  bodyLines = 1,
  pill = false,
  titleWidth = 'w-[min(420px,80vw)]',
}: Readonly<{
  bodyLines?: 1 | 2;
  pill?: boolean;
  titleWidth?: string;
}>) {
  return (
    <div className={HEAD}>
      <div className="flex h-12 w-full items-center justify-center md:h-16">
        <span className={cn(BAR, 'h-8 md:h-11', titleWidth)} />
      </div>
      <div className="flex w-full max-w-[560px] flex-col items-center gap-2">
        <span className={cn(BAR, 'h-3.5 w-[min(460px,82vw)] md:h-4')} />
        {bodyLines === 2 ? (
          <span className={cn(BAR, 'h-3.5 w-[min(320px,60vw)] md:h-4')} />
        ) : null}
      </div>
      {pill ? (
        <div className="pt-2">
          <span className={`block h-6 w-56 rounded-full ${GHOST_FILL}`} />
        </div>
      ) : null}
    </div>
  );
}

function FootGhost({
  last = false,
  withBack = true,
}: Readonly<{ last?: boolean; withBack?: boolean }>) {
  const barClass = cn(
    'pointer-events-none absolute inset-x-0 bottom-[max(16px,env(safe-area-inset-bottom))] z-20 flex flex-col items-stretch gap-2.5 px-gutter pt-3 md:bottom-12 md:flex-row md:items-center md:gap-2',
    last ? 'md:justify-between' : 'md:justify-end',
  );
  return (
    <div aria-hidden="true" className={barClass}>
      {last ? (
        <ButtonFace
          className="w-full justify-center md:w-auto md:shrink-0"
          size="lg"
          variant="glass"
        >
          {WELCOME_COPY.actions.finishWithoutConnecting}
        </ButtonFace>
      ) : null}
      <div className="flex w-full items-center justify-between gap-2 md:w-auto md:justify-end">
        {withBack ? (
          <ButtonFace icon={arrowLeftGlyph} size="lg" variant="glass">
            {WELCOME_COPY.actions.back}
          </ButtonFace>
        ) : (
          <span className="md:hidden" />
        )}
        <ButtonFace
          className="min-w-0 flex-1 justify-center sm:min-w-[176px] sm:flex-none"
          size="lg"
          trailingIcon={last ? undefined : arrowRightGlyph}
          variant="primary"
        >
          {last ? WELCOME_COPY.actions.doneForNow : WELCOME_COPY.actions.skip}
        </ButtonFace>
      </div>
    </div>
  );
}

function GridSkeletonBody({
  subline = false,
  withTabs = false,
}: Readonly<{ subline?: boolean; withTabs?: boolean }>) {
  return (
    <div className="relative h-full">
      <WelcomeScroll>
        <div className={WIDE_COLUMN}>
          <HeadGhost
            bodyLines={withTabs ? 2 : 1}
            titleWidth={
              withTabs ? 'w-[min(460px,82vw)]' : 'w-[min(440px,80vw)]'
            }
          />
          <div className="flex flex-col items-stretch gap-5">
            <span
              className={`mx-auto block h-12 w-full max-w-[560px] rounded-full ${GHOST_FILL}`}
            />
            {withTabs ? (
              <div className="flex min-h-10 w-full justify-center">
                <span
                  className={`block h-10 w-72 max-w-full rounded-full ${GHOST_FILL}`}
                />
              </div>
            ) : null}
          </div>
          <div className={WELCOME_POSTER_GRID}>
            {POSTER_SLOT_INDICES.map((key) => {
              const slotClass = cn('flex flex-col gap-2', posterSlotClass(key));
              return (
                <div className={slotClass} key={key}>
                  <span
                    className={`block aspect-2/3 rounded-12 ${GHOST_FILL}`}
                  />
                  <div className="flex flex-col gap-1.5 px-0.5">
                    <span className={cn(BAR, 'h-4 w-3/4')} />
                    {subline ? <span className={cn(BAR, 'h-3 w-1/2')} /> : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </WelcomeScroll>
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
  const popularCard = cn(
    POPULAR_CARD_CLASS,
    'gap-7 shadow-none md:p-7',
    GHOST_FILL,
  );
  const filterGhost = cn(POPULAR_FILTER_CLASS, 'ml-0', FLAT);
  const serviceCardGhost = cn(APP_CARD_CLASS, GHOST_FILL);

  return (
    <div
      aria-busy="true"
      aria-label="Loading"
      className={cn(
        'relative flex h-dvh items-center justify-center overflow-hidden',
        PULSE,
      )}
    >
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
        {/* Default / Intro (redirect after login or `/welcome` with no `?step=`) */}
        <div className="mx-auto flex h-full w-full max-w-page flex-col justify-end px-gutter pt-20 pb-20 md:pt-24 md:pb-28 [html[data-welcome-step=history]_&]:hidden [html[data-welcome-step=services]_&]:hidden [html[data-welcome-step=username]_&]:hidden [html[data-welcome-step=watched]_&]:hidden [html[data-welcome-step=watching]_&]:hidden">
          <div className="flex w-full max-w-[600px] flex-col items-start gap-5">
            <span className={`block h-6 w-52 rounded-full ${GHOST_FILL}`} />
            <div className="flex h-12 w-full items-center md:h-16">
              <span className={cn(BAR, 'h-9 w-56 md:h-12 md:w-72')} />
            </div>
            <div className="flex w-full max-w-[540px] flex-col gap-2.5">
              <span className={cn(BAR, 'h-3.5 w-full md:h-4')} />
              <span className={cn(BAR, 'h-3.5 w-3/4 md:h-4')} />
            </div>
            <div className="pt-3">
              <ButtonFace
                className="min-w-[160px] justify-center"
                size="lg"
                trailingIcon={arrowRightGlyph}
                variant="primary"
              >
                {WELCOME_COPY.intro.start}
              </ButtonFace>
            </div>
          </div>
        </div>

        {/* Step 1: Services */}
        <div className="hidden h-full [html[data-welcome-step=services]_&]:block">
          <div className="relative h-full">
            <WelcomeScroll>
              <div className={CENTERED_WIDE_COLUMN}>
                <HeadGhost pill titleWidth="w-[min(480px,82vw)]" />
                <div className={popularCard}>
                  <div className="flex flex-col gap-3.5">
                    <div
                      className={cn(POPULAR_HEAD_CLASS, 'mb-0 justify-between')}
                    >
                      <span className={POPULAR_TITLE_CLASS}>
                        <span
                          className={`size-2 shrink-0 rounded-full ${GHOST_FILL_OVER}`}
                        />
                        <span className={cn(BAR_OVER, 'h-5 w-48')} />
                      </span>
                      <div className="ml-auto flex items-center gap-3 max-md:w-full max-md:flex-wrap">
                        <span className={cn(BAR_OVER, 'h-4 w-16')} />
                        <InputShell className={filterGhost}>
                          <span className="size-4" />
                        </InputShell>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={cn(BAR_OVER, 'h-3.5 w-5 shrink-0')} />
                      <span className={cn(BAR_OVER, 'h-4 w-60 max-w-full')} />
                      <span className={cn(BAR_OVER, 'h-4 w-12 shrink-0')} />
                    </div>
                  </div>
                  <div className={POPULAR_GRID_CLASS}>
                    {SERVICE_SLOT_INDICES.map((key) => {
                      const tileClass = cn(
                        'flex flex-col items-center gap-2 rounded-16 px-2 pt-4 pb-3',
                        GHOST_FILL_OVER,
                        serviceSlotClass(key),
                      );
                      return (
                        <span className={tileClass} key={key}>
                          <span
                            className={`size-14 rounded-14 max-md:size-11 ${GHOST_FILL_OVER}`}
                          />
                          <span className={cn(BAR_OVER, 'h-3.5 w-14')} />
                        </span>
                      );
                    })}
                  </div>
                  <span className={cn(POPULAR_MORE_CLASS, 'self-center pt-1')}>
                    <span className={cn(BAR_OVER, 'h-4 w-24')} />
                  </span>
                </div>
              </div>
            </WelcomeScroll>
            <FootGhost withBack={false} />
          </div>
        </div>

        {/* Step 2: Watching */}
        <div className="hidden h-full [html[data-welcome-step=watching]_&]:block">
          <GridSkeletonBody subline />
        </div>

        {/* Step 3: Watched */}
        <div className="hidden h-full [html[data-welcome-step=watched]_&]:block">
          <GridSkeletonBody withTabs />
        </div>

        {/* Step 4: Username */}
        <div className="hidden h-full [html[data-welcome-step=username]_&]:block">
          <div className="relative h-full">
            <WelcomeScroll>
              <div className={NARROW_COLUMN}>
                <HeadGhost titleWidth="w-[min(360px,76vw)]" />
                <div className={cn(CARD_GHOST, 'flex flex-col gap-4')}>
                  <span
                    className={`block h-12 w-full rounded-10 ${GHOST_FILL_OVER}`}
                  />
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`size-3.5 shrink-0 rounded-full ${GHOST_FILL_OVER}`}
                    />
                    <span className={cn(BAR_OVER, 'h-4 w-52 max-w-full')} />
                  </div>
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <span
                      className={`block h-9 w-28 rounded-full ${GHOST_FILL_OVER}`}
                    />
                    <span className={cn(BAR_OVER, 'h-4 w-64 max-w-full')} />
                  </div>
                </div>
                <div className={cn(CARD_GHOST, 'flex flex-col gap-4')}>
                  <div className="flex flex-col gap-1.5">
                    <span className={cn(BAR_OVER, 'h-5 w-32')} />
                    <span className={cn(BAR_OVER, 'h-4 w-56 max-w-full')} />
                  </div>
                </div>
              </div>
            </WelcomeScroll>
            <FootGhost />
          </div>
        </div>

        {/* Step 5: History */}
        <div className="hidden h-full [html[data-welcome-step=history]_&]:block">
          <div className="relative h-full">
            <WelcomeScroll>
              <div className={SETTINGS_COLUMN}>
                <HeadGhost bodyLines={2} titleWidth="w-[min(380px,76vw)]" />
                <div className="flex flex-col gap-8">
                  <div className="flex flex-col gap-4">
                    <div className="flex min-h-6 items-center justify-between gap-x-4 gap-y-1 max-md:flex-col max-md:items-start">
                      <span className="flex items-center gap-3">
                        <span
                          className={`size-2 shrink-0 rounded-full ${GHOST_FILL}`}
                        />
                        <span className={cn(BAR, 'h-4 w-36')} />
                      </span>
                      <div className={GROUP_NOTE_CLASS}>
                        <span className={cn(BAR, 'size-3.5 shrink-0')} />
                        <span className={cn(BAR, 'h-3.5 w-56 max-w-full')} />
                      </div>
                    </div>
                    <div className="flex flex-col gap-4">
                      {HISTORY_SLOT_INDICES.map((key) => {
                        const cardClass = cn(
                          serviceCardGhost,
                          historySlotClass(key),
                        );
                        return (
                          <div className={cardClass} key={key}>
                            <div className="grid grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 p-6 md:flex md:gap-4">
                              <span
                                className={`size-12 shrink-0 rounded-12 ${GHOST_FILL_OVER}`}
                              />
                              <span className="flex min-w-0 flex-col gap-2 max-md:col-span-2">
                                <span className={cn(BAR_OVER, 'h-5 w-28')} />
                                <span className="flex items-center gap-2">
                                  <span
                                    className={`size-2 shrink-0 rounded-full ${GHOST_FILL_OVER}`}
                                  />
                                  <span
                                    className={cn(BAR_OVER, 'h-3.5 w-24')}
                                  />
                                </span>
                              </span>
                              <span
                                className={cn(
                                  'ml-auto block w-20 rounded-full max-md:ml-0',
                                  APP_TOGGLE_CLASS,
                                  GHOST_FILL_OVER,
                                )}
                              />
                            </div>
                          </div>
                        );
                      })}
                      <div
                        className={cn(
                          'flex justify-center pt-1',
                          HISTORY_MORE_CLASS,
                        )}
                      >
                        <span
                          className={`block h-9 w-36 rounded-full ${GHOST_FILL}`}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-4 border-t border-white/8 pt-8">
                    <div className="flex min-h-6 items-center justify-between gap-x-4 gap-y-1 max-md:flex-col max-md:items-start">
                      <span className="flex items-center gap-3">
                        <span
                          className={`size-2 shrink-0 rounded-full ${GHOST_FILL}`}
                        />
                        <span className={cn(BAR, 'h-4 w-28')} />
                      </span>
                      <div className={GROUP_NOTE_CLASS}>
                        <span className={cn(BAR, 'size-3.5 shrink-0')} />
                        <span className={cn(BAR, 'h-3.5 w-28')} />
                      </div>
                    </div>
                    <div className={serviceCardGhost}>
                      <div className="grid grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 p-6 md:flex md:gap-4">
                        <span
                          className={`size-12 shrink-0 rounded-12 ${GHOST_FILL_OVER}`}
                        />
                        <span className="flex min-w-0 flex-col gap-2 max-md:col-span-2">
                          <span className={cn(BAR_OVER, 'h-5 w-20')} />
                          <span className="flex items-center gap-2">
                            <span
                              className={`size-2 shrink-0 rounded-full ${GHOST_FILL_OVER}`}
                            />
                            <span className={cn(BAR_OVER, 'h-3.5 w-24')} />
                          </span>
                        </span>
                        <span
                          className={cn(
                            'ml-auto block w-20 rounded-full max-md:ml-0',
                            APP_TOGGLE_CLASS,
                            GHOST_FILL_OVER,
                          )}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </WelcomeScroll>
            <FootGhost last />
          </div>
        </div>
      </div>
    </div>
  );
}
