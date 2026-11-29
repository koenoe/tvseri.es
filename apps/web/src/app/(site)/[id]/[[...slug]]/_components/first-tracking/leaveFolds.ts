import { useState } from 'react';

/**
 * Whether the prompt's leaving folds (`PromptFold`) or it just goes. It
 * folds when it leaves because of the viewer: an answer pressed, or a mark
 * after it asked them. The page load's own first decision (the viewer's
 * marks coming in, which the pre-paint hint didn't know) removes it at
 * once: no motion on a first visit or a refresh.
 */
export default function useLeaveFolds(
  decision: 'unknown' | 'ask' | 'hide',
  answered: boolean,
): boolean {
  const [asked, setAsked] = useState(decision === 'ask');
  if (decision === 'ask' && !asked) {
    setAsked(true);
  }
  return asked || answered;
}
