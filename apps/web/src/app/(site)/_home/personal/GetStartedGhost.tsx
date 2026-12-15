import { GHOST_LOOK } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { PASSKEY_OFFER } from '@/lib/passkeys/passkeyCopy';

import {
  GET_STARTED_GRID,
  GET_STARTED_SECTION,
  GetStartedHead,
  STEP_COPY,
  STEP_ORDER,
} from './GetStarted';
import {
  PASSKEY_OFFER_BOX,
  STEP_CARD,
  STEP_CIRCLE,
  StepText,
} from './GetStartedStep';

const COUNT = cn('h-5.5 w-12 rounded-full', GHOST_LOOK.loading);
const CIRCLE = cn(STEP_CIRCLE, GHOST_LOOK.loading);
/** Shown only when the viewer's last Home visit drew the passkey offer (`data-home-passkey`) */
const OFFER_GHOST = cn(
  'hidden [html[data-home-passkey]_&]:flex',
  PASSKEY_OFFER_BOX,
);
const OFFER_ICON = cn('size-5 shrink-0 rounded-full', GHOST_LOOK.loading);
const OFFER_ACTION = cn('h-9 w-20 rounded-full', GHOST_LOOK.loading);

/**
 * The section itself, as its steps' copy is static; only what comes with the
 * data is a ghost: the "0 of 3" count and each step's circle (a number, or the
 * check of a step done). The cards take their real height from their real text.
 */
export default function GetStartedGhost() {
  return (
    <section
      aria-hidden
      className={GET_STARTED_SECTION}
      data-placeholder="get-started"
    >
      <GetStartedHead count={<span className={COUNT} />} />
      <div className={GET_STARTED_GRID}>
        {STEP_ORDER.map((key) => (
          <div className={STEP_CARD} key={key}>
            <span className={CIRCLE} />
            <StepText body={STEP_COPY[key].body} title={STEP_COPY[key].title} />
          </div>
        ))}
      </div>
      <div className={OFFER_GHOST}>
        <span className={OFFER_ICON} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <b className="text-body font-semibold text-white">
            {PASSKEY_OFFER.title}
          </b>
          <span className="text-body-sm text-white/60">
            {PASSKEY_OFFER.body}
          </span>
        </span>
        <span className="flex shrink-0 gap-2 max-md:w-full max-md:justify-end">
          <span className={OFFER_ACTION} />
          <span className={OFFER_ACTION} />
        </span>
      </div>
    </section>
  );
}
