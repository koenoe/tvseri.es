import { PULSE } from '@/components/ui/ghost/ghosts';
import cn from '@/lib/cn';
import { WELCOME_COPY } from '@/lib/welcome/copy';

import type { WelcomeDevice } from '../../_data/loadWelcome';
import { SETTINGS_COLUMN } from '../layout';
import HistoryGhost from '../steps/HistoryGhost';
import WelcomeScroll from '../WelcomeScroll';
import { HeadGhost } from './parts';

/** The line for the device on `<html>`, in the static shell */
const SHELL_BODY = {
  chromium: 'hidden [html[data-welcome-device=chromium]_&]:inline',
  elsewhere: '[html[data-welcome-device=chromium]_&]:hidden',
} as const;

const SHELL_LINE = (
  <>
    <span className={SHELL_BODY.chromium}>{WELCOME_COPY.history.body}</span>
    <span className={SHELL_BODY.elsewhere}>
      {WELCOME_COPY.history.laterBody}
    </span>
  </>
);

/**
 * Bring in the rest's page while it loads: its head in its words (desktop
 * Chromium connects here; elsewhere it says to, later) and its groups.
 * Without `device` (the static shell) the device on `<html>`. `pulse` on its
 * own (the step's chunk on its way); the page's skeleton pulses as one
 */
export default function HistoryStepGhost({
  device,
  pulse = false,
}: Readonly<{ device?: WelcomeDevice; pulse?: boolean }>) {
  const columnClass = cn(SETTINGS_COLUMN, pulse && PULSE);
  const body =
    device === undefined
      ? SHELL_LINE
      : device === 'chromium'
        ? WELCOME_COPY.history.body
        : WELCOME_COPY.history.laterBody;
  return (
    <WelcomeScroll>
      <div aria-busy={pulse || undefined} className={columnClass}>
        <HeadGhost body={body} title={WELCOME_COPY.history.title} />
        <HistoryGhost device={device} />
      </div>
    </WelcomeScroll>
  );
}
