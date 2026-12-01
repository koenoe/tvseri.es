'use client';

import CrossFade from '@/components/motion/CrossFade';
import Button from '@/components/ui/button/Button';
import { HIT_Y } from '@/components/ui/button/hitArea';
import {
  closeGlyph,
  extensionGlyph,
  historyGlyph,
  refreshGlyph,
} from '@/components/ui/icon/glyphs';
import type { Glyph } from '@/components/ui/icon/types';
import { focusOnMount } from '@/lib/a11y/focusOnMount';
import { ignoreKeyRepeat } from '@/lib/a11y/ignoreKeyRepeat';
import { MD_BUTTON } from '../../_lib/appButtons';
import { type HandoffNote, type Held, handoffNote } from '../_lib/handoff';
import HandoffBlock from './HandoffBlock';
import HowItWorksLink from '@/components/extension/HowItWorksLink';
import LinkCodeField from './LinkCodeField';
import { useConnectedService } from './ServiceContext';
import SetupSteps from './SetupSteps';
import type { Countdown } from './usePairing';

/**
 * The code (and what the extension does with it) stands 28px clear of the
 * steps: the body's 20px gap and 8px more
 */
const CODE_GROUP = 'flex flex-col gap-4';
const CODE_GROUP_BEFORE_STEPS = `${CODE_GROUP} mb-2`;

/** The pairing's lead action: 40px, 44px to the pointer */
const LEAD_BUTTON = `${MD_BUTTON} relative ${HIT_Y[2]}`;

/** Cancel's press while the session is on its way: nothing to undo yet */
const holdStill = () => undefined;

type Lead = Readonly<{ glyph: Glyph; label: string; renew: boolean }>;

/** The action before Cancel, if any: the same code again, or a new one */
function leadOf(
  expired: boolean,
  held: Held | null,
  note: HandoffNote | null,
): Lead | null {
  if (expired || note?.action === 'renew') {
    return { glyph: historyGlyph, label: 'Get a new code', renew: true };
  }
  if (note?.action === 'retry') {
    return { glyph: refreshGlyph, label: 'Try again', renew: false };
  }
  if (note?.action !== 'reopen') {
    return null;
  }
  return held?.kind === 'closed'
    ? { glyph: extensionGlyph, label: 'Open it again', renew: false }
    : { glyph: extensionGlyph, label: 'Open the extension', renew: false };
}

/**
 * Pairing: the code, then Cancel. Before the extension has it, the steps
 * under it; once it holds it (`held`), what it is doing with it under the
 * code, which stays to compare with the popup's: continue in its popup, it
 * closed (open it again), the link on its way (Cancel waits), or why it
 * failed (try again with the same code, or a new one where the code is
 * spent). An older extension links by itself, and why it couldn't is said
 * under the code (`notice`). The lead action is one button in one place,
 * so focus on it stays as its words change.
 */
export default function ServicePairingBody({
  code,
  countdown,
  expired,
  held,
  notice,
  onCancel,
  onRenew,
  onReopen,
}: Readonly<{
  code: string;
  countdown: Countdown;
  expired: boolean;
  /** What the extension is doing with the code; null before it has it */
  held: Held | null;
  /** An older extension's reason it couldn't link, in the popup's words */
  notice: string | null;
  onCancel: () => void;
  onRenew: () => void;
  /** Hands the same code to the extension again, which opens its popup */
  onReopen: () => void;
}>) {
  const service = useConnectedService();
  // An expired code's words no longer apply: a new code is the way on
  const note = held && !expired ? handoffNote(held, service, code) : null;
  const shown = expired || note ? null : notice;
  // Empty, it is out of the flow (no gap) but stays in the tree, so its
  // first words are announced
  const noticeClass = shown ? 'text-meta text-white/80' : 'sr-only';
  // The block is drawn only, and the strike on an expired code too: say
  // each once here
  let spoken = shown;
  if (expired) {
    spoken = 'Code expired. Get a new code.';
  } else if (note) {
    spoken = `${note.title}. ${note.line}`;
  }
  const lead = leadOf(expired, held, note);
  const holdCancel = note?.holdCancel === true;
  const group = held ? CODE_GROUP : CODE_GROUP_BEFORE_STEPS;
  const blockKey = note ? note.title : 'none';
  return (
    <>
      <div className={group} data-pairing="">
        <LinkCodeField code={code} countdown={countdown} expired={expired} />
        {/* What the extension does with it rises in, and each change
            cross-fades in its place */}
        {note ? (
          <CrossFade swapKey={blockKey}>
            <HandoffBlock note={note} />
          </CrossFade>
        ) : null}
        <p aria-live="polite" className={noticeClass}>
          {spoken}
        </p>
      </div>
      {held ? null : <SetupSteps lines={service.copy.steps} />}
      {/* Focus arrives on Cancel from a press (Connect, Get a new code):
          Enter held there mustn't press it too */}
      <div
        className="flex flex-wrap items-center gap-3"
        data-pairing=""
        onKeyDownCapture={ignoreKeyRepeat}
      >
        {lead ? (
          <Button
            className={LEAD_BUTTON}
            icon={lead.glyph}
            onClick={lead.renew ? onRenew : onReopen}
            variant="tonal"
          >
            {lead.label}
          </Button>
        ) : null}
        {/* Keyed by the code: each new code (Connect, Get a new code)
            puts focus here, where the button pressed has gone */}
        <Button
          aria-disabled={holdCancel || undefined}
          className={MD_BUTTON}
          icon={closeGlyph}
          key={code}
          onClick={holdCancel ? holdStill : onCancel}
          ref={focusOnMount}
          variant={expired || held ? 'quiet' : 'tonal'}
        >
          Cancel
        </Button>
        <HowItWorksLink />
      </div>
    </>
  );
}
