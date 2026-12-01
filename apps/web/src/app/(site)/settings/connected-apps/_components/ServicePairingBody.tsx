'use client';

import HowItWorksLink from '@/components/extension/HowItWorksLink';
import SwapIn from '@/components/motion/SwapIn';
import Button from '@/components/ui/button/Button';
import { HIT_Y } from '@/components/ui/button/hitArea';
import {
  closeGlyph,
  extensionGlyph,
  historyGlyph,
} from '@/components/ui/icon/glyphs';
import { focusOnMount } from '@/lib/a11y/focusOnMount';
import { ignoreKeyRepeat } from '@/lib/a11y/ignoreKeyRepeat';
import { MD_BUTTON } from '../../_lib/appButtons';
import ConfirmInExtension from './ConfirmInExtension';
import LinkCodeField from './LinkCodeField';
import { useConnectedService } from './ServiceContext';
import SetupSteps from './SetupSteps';
import type { Countdown } from './usePairing';

/**
 * The code (and why it couldn't link) stands 28px clear of the steps: the
 * body's 20px gap and 8px more; the confirm block keeps the gap alone
 */
const CODE_GROUP = 'flex flex-col gap-4';
const CODE_GROUP_BEFORE_STEPS = `${CODE_GROUP} mb-2`;

/** The pairing's lead action: 40px, 44px to the pointer */
const LEAD_BUTTON = `${MD_BUTTON} relative ${HIT_Y[2]}`;

/**
 * The action before Cancel, in one slot: a code expiring while confirming
 * turns the same button into Get a new code, so focus on it stays.
 */
function PairingLead({
  confirming,
  expired,
  onRenew,
  onReopen,
}: Readonly<{
  confirming: boolean;
  expired: boolean;
  onRenew: () => void;
  onReopen: () => void;
}>) {
  if (expired) {
    return (
      <Button
        className={LEAD_BUTTON}
        icon={historyGlyph}
        onClick={onRenew}
        variant="tonal"
      >
        Get a new code
      </Button>
    );
  }
  return confirming ? (
    <Button
      className={LEAD_BUTTON}
      icon={extensionGlyph}
      onClick={onReopen}
      variant="tonal"
    >
      Open the extension
    </Button>
  ) : null;
}

/**
 * Pairing: the code above the steps, then Cancel. With the extension
 * installed the code is already on its way: once the extension has it
 * (`confirming`), the card says to confirm in its popup, with the code to
 * compare, and can open the popup again. An older extension links by
 * itself, and why it couldn't is said under the code.
 */
export default function ServicePairingBody({
  code,
  confirming,
  countdown,
  expired,
  notice,
  onCancel,
  onRenew,
  onReopen,
}: Readonly<{
  code: string;
  /** The extension's popup is asking the viewer to confirm */
  confirming: boolean;
  countdown: Countdown;
  expired: boolean;
  /** The extension's reason it couldn't link, in the popup's words */
  notice: string | null;
  onCancel: () => void;
  onRenew: () => void;
  /** Hands the code to the extension again, which opens its popup again */
  onReopen: () => void;
}>) {
  const { copy } = useConnectedService();
  // An expired code's notice no longer applies: a new code is the way on
  const shown = expired ? null : notice;
  // Empty, it is out of the flow (no gap) but stays in the tree, so its
  // first words are announced
  const noticeClass = shown ? 'text-meta text-white/80' : 'sr-only';
  // The confirm block takes the code's place silently, and the strike on
  // an expired code is drawn: say each once here
  let spoken = shown;
  if (expired) {
    spoken = 'Code expired. Get a new code.';
  } else if (!shown && confirming) {
    spoken = 'Confirm in the extension, top right of Chrome';
  }
  const group = confirming ? CODE_GROUP : CODE_GROUP_BEFORE_STEPS;
  return (
    <>
      <div className={group} data-pairing="">
        {/* the confirm block rises into the code's place */}
        <SwapIn swapKey={confirming ? 'confirm' : 'code'}>
          {confirming ? (
            <ConfirmInExtension code={code} />
          ) : (
            <LinkCodeField
              code={code}
              countdown={countdown}
              expired={expired}
            />
          )}
        </SwapIn>
        <p aria-live="polite" className={noticeClass}>
          {spoken}
        </p>
      </div>
      {confirming ? null : <SetupSteps lines={copy.steps} />}
      {/* Focus arrives on Cancel from a press (Connect, Get a new code):
          Enter held there mustn't press it too */}
      <div
        className="flex flex-wrap items-center gap-3"
        data-pairing=""
        onKeyDownCapture={ignoreKeyRepeat}
      >
        <PairingLead
          confirming={confirming}
          expired={expired}
          onRenew={onRenew}
          onReopen={onReopen}
        />
        {/* Keyed by the code: each new code (Connect, Get a new code)
            puts focus here, where the button pressed has gone */}
        <Button
          className={MD_BUTTON}
          icon={closeGlyph}
          key={code}
          onClick={onCancel}
          ref={focusOnMount}
          variant={expired || confirming ? 'quiet' : 'tonal'}
        >
          Cancel
        </Button>
        <HowItWorksLink />
      </div>
    </>
  );
}
