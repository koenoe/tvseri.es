'use client';

import { createContext, type ReactNode, use } from 'react';

export type PromptAnswers = Readonly<{
  onStarting: () => void;
  onUpTo: () => void;
  /** Hover, focus or first touch of "I'm up to…": fetch its dialog's code */
  onUpToIntent?: () => void;
  onFinished: () => void;
  onNotNow: () => void;
}>;

/** What the card's buttons do: `FirstTrackingPrompt` provides it */
export const PromptAnswersContext = createContext<PromptAnswers | null>(null);

const PRESS = {
  finished: 'onFinished',
  notNow: 'onNotNow',
  starting: 'onStarting',
  upTo: 'onUpTo',
} as const;

/**
 * One of the card's buttons, the only part of it the browser runs: the card
 * is drawn on the server (`PromptCard`), so its markup stays out of the
 * page's scripts.
 */
export default function PromptAnswer({
  action,
  children,
  className,
}: Readonly<{
  action: keyof typeof PRESS;
  children: ReactNode;
  className: string;
}>) {
  const answers = use(PromptAnswersContext);
  const upTo = action === 'upTo';
  const intent = upTo ? answers?.onUpToIntent : undefined;
  return (
    <button
      aria-haspopup={upTo ? 'dialog' : undefined}
      className={className}
      onClick={answers?.[PRESS[action]]}
      onFocus={intent}
      onPointerEnter={intent}
      type="button"
    >
      {children}
    </button>
  );
}
