'use client';

import type { SetupPart } from '@tvseri.es/schemas';
import { type RefObject, useCallback, useMemo } from 'react';

import type { WelcomeStep } from '@/lib/welcome/flow';

import { refreshSetupHint } from './refreshSetupHint';

/**
 * How the flow moves from `step`: Start, Back (none on the first step) and
 * forward (out to `next` from the last). Arriving on the last step reads
 * Finish setting up again once the save in flight (`pending`) is in, so
 * Home's first frame after the welcome holds the card the server will draw.
 */
export default function useStepNav({
  go,
  leave,
  pending,
  step,
  steps,
}: Readonly<{
  go: (to: WelcomeStep) => void;
  leave: () => void;
  pending: RefObject<Promise<unknown> | null>;
  step: WelcomeStep;
  steps: ReadonlyArray<SetupPart>;
}>) {
  const index = step === 'intro' ? -1 : steps.indexOf(step);
  const last = index === steps.length - 1;
  const prevStep = index > 0 ? steps[index - 1] : undefined;
  const nextStep = last ? undefined : steps[index + 1];

  const back = useMemo(
    () => (prevStep ? () => go(prevStep) : null),
    [go, prevStep],
  );
  const forward = useCallback(() => {
    if (!nextStep) {
      leave();
      return;
    }
    go(nextStep);
    if (nextStep === steps.at(-1)) {
      void refreshSetupHint(pending.current ?? undefined);
    }
  }, [go, leave, nextStep, pending, steps]);
  const start = useCallback(() => {
    const first = steps[0];
    if (first) {
      go(first);
    }
  }, [go, steps]);

  return { back, forward, index, last, start };
}
