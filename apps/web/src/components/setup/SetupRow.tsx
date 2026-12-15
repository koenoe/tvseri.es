'use client';

import type { AppSetup } from '@tvseri.es/schemas';
import Link from 'next/link';
import { useState, useTransition } from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';
import { buttonStyles } from '@/components/ui/button/buttonStyles';
import { HIT_Y } from '@/components/ui/button/hitArea';
import { arrowRightGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { showToast } from '@/components/ui/toast/showToast';
import { SAVE_FAILED } from '@/lib/actions/saveFailed';
import cn from '@/lib/cn';
import { dismissWelcome } from '@/lib/welcome/actions';
import { fill, SETUP_COPY } from '@/lib/welcome/copy';
import { welcomePath } from '@/lib/welcome/link';
import { persistSetupHint } from '@/lib/welcome/setupHint';
import { SetupAura, SetupStage } from './SetupPreview';
import {
  SETUP_BARS,
  SETUP_CARD,
  SETUP_COPY_WRAP,
  SETUP_EYEBROW,
  SETUP_LEFT,
  SETUP_SLOT,
  SETUP_STAGE,
  setupBar,
} from './setupLayout';

const CTA_CLASS = buttonStyles({
  className:
    'group w-full justify-center font-semibold @[680px]:w-auto @[680px]:justify-start',
  size: 'md',
  variant: 'primary',
});

const DISMISS_CLASS = `${HIT_Y[12]} relative cursor-pointer text-caption text-white/60 underline decoration-white/25 underline-offset-3 transition-colors hover:text-white disabled:pointer-events-none disabled:opacity-50`;

/**
 * Finish setting up, while any part is open: `BAR_GLASS` card (matching Home's
 * `In progress` lane) with a soft poster/brand colour aura blooming behind the
 * right-hand preview stage, five progress pills up top, step heading & copy,
 * one solid white primary CTA into `/welcome` at the first open step, and a
 * quiet small link to finish onboarding without connecting services.
 */
export default function SetupRow({
  className,
  next,
  setup,
}: Readonly<{
  className?: string;
  next?: string;
  setup: AppSetup;
}>) {
  const [dismissed, setDismissed] = useState(false);
  const [pending, startDismiss] = useTransition();

  if (dismissed) {
    return null;
  }

  const href = welcomePath({ next, step: setup.next });
  const doneLabel = fill(SETUP_COPY.doneLabel, {
    done: setup.doneCount,
    total: setup.total,
  });
  const dismissLabel =
    setup.next === 'history' ? SETUP_COPY.dismissHistory : SETUP_COPY.dismiss;
  const sectionClass = cn('@container', className);

  const onDismiss = () => {
    setDismissed(true);
    const username = setup.handle ?? readDisplayUsername(document.cookie);
    persistSetupHint(username, null);
    startDismiss(async () => {
      const result = await dismissWelcome().catch(() => null);
      if (!result?.ok) {
        setDismissed(false);
        showToast({ title: SAVE_FAILED, tone: 'error' });
      }
    });
  };

  return (
    <section
      aria-label={setup.title}
      className={sectionClass}
      data-slot={SETUP_SLOT}
    >
      <div className={SETUP_CARD}>
        <SetupAura next={setup.next} posters={setup.posters} />

        <div className={SETUP_LEFT}>
          <div className={SETUP_EYEBROW}>
            <span className="inline-flex items-center gap-2.5 text-title-3 whitespace-nowrap text-white">
              <span
                aria-hidden="true"
                className="size-2 shrink-0 rounded-full bg-cyan shadow-[0_0_9px_rgb(0_255_255/0.75)]"
              />
              {setup.title}
            </span>
            <span className="text-body-sm text-white/60 tabular-nums">
              {doneLabel}
            </span>
            <span aria-hidden="true" className={SETUP_BARS}>
              {setup.bars.map((bar) => {
                const isNext = !bar.done && bar.part === setup.next;
                const barClass = setupBar(bar.done, isNext);
                const barState = bar.done ? 'done' : isNext ? 'next' : 'open';
                return (
                  <span
                    className={barClass}
                    data-bar={barState}
                    key={bar.part}
                  />
                );
              })}
            </span>
          </div>

          <div className={SETUP_COPY_WRAP}>
            <h2 className="text-title-2 text-balance text-white">
              {setup.heading}
            </h2>
            <p className="max-w-[470px] text-body-sm text-pretty text-white/80">
              {setup.body}
            </p>
          </div>

          <div className="mt-0.5 flex w-full flex-col items-center gap-x-4 gap-y-2 @[680px]:w-auto @[680px]:flex-row">
            <Link className={CTA_CLASS} href={href}>
              <span>{setup.action}</span>
              <Icon
                className="transition-transform duration-150 ease-out group-hover:translate-x-0.5"
                glyph={arrowRightGlyph}
                size={14}
              />
            </Link>
            <button
              className={DISMISS_CLASS}
              disabled={pending}
              onClick={onDismiss}
              type="button"
            >
              {dismissLabel}
            </button>
          </div>
        </div>

        <div aria-hidden="true" className={SETUP_STAGE}>
          <SetupStage
            handle={setup.handle}
            next={setup.next}
            posters={setup.posters}
          />
        </div>
      </div>
    </section>
  );
}
