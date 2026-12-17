import type { AppSetup } from '@tvseri.es/schemas';
import Link from 'next/link';
import { buttonStyles } from '@/components/ui/button/buttonStyles';
import { arrowRightGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import { fill, SETUP_COPY } from '@/lib/welcome/copy';
import { welcomePath } from '@/lib/welcome/link';
import SetupClosable from './SetupClosable';
import SetupCloseButton from './SetupCloseButton';
import { SetupAura, SetupStage } from './SetupPreview';
import {
  SETUP_BARS,
  SETUP_BODY,
  SETUP_CARD,
  SETUP_COPY_WRAP,
  SETUP_COUNT,
  SETUP_EYEBROW,
  SETUP_HEADING,
  SETUP_HELD_BACK,
  SETUP_LEFT,
  SETUP_SLOT,
  SETUP_STAGE,
  setupBar,
} from './setupLayout';

const CTA_CLASS = buttonStyles({
  className:
    'group mt-0.5 w-full justify-center font-semibold @[680px]:w-auto @[680px]:justify-start',
  size: 'md',
  variant: 'primary',
});

/**
 * Finish setting up, while any part is open: `BAR_GLASS` card (matching Home's
 * `In progress` lane) with a soft poster/brand colour aura blooming behind the
 * right-hand preview stage, five progress pills up top, step heading & copy,
 * and one solid white primary CTA into `/welcome` at the first open step.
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
  const href = welcomePath({ next, step: setup.next });
  const doneLabel = fill(SETUP_COPY.doneLabel, {
    done: setup.doneCount,
    total: setup.total,
  });
  const sectionClass = cn('@container', className);

  // held back on the outer box: an empty wrapper still takes the column's gap
  return (
    <SetupClosable className={SETUP_HELD_BACK} setup={setup}>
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
              <span className={SETUP_COUNT}>{doneLabel}</span>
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
              <h2 className={SETUP_HEADING}>{setup.heading}</h2>
              <p className={SETUP_BODY}>{setup.body}</p>
            </div>

            <Link className={CTA_CLASS} href={href}>
              <span>{setup.action}</span>
              <Icon
                className="transition-transform duration-150 ease-out group-hover:translate-x-0.5"
                glyph={arrowRightGlyph}
                size={14}
              />
            </Link>
          </div>

          <div aria-hidden="true" className={SETUP_STAGE}>
            <SetupStage
              handle={setup.handle}
              next={setup.next}
              posters={setup.posters}
              services={setup.preview.services}
            />
          </div>
          {/* After the CTA in reading and focus order (the stage is hidden
            from both); placed top right on the card */}
          <SetupCloseButton label={setup.close.label} />
        </div>
      </section>
    </SetupClosable>
  );
}
