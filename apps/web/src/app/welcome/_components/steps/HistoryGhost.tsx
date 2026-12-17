import ExtensionStatusSkeleton from '@/components/connections/ExtensionStatusSkeleton';
import PlexSkeleton from '@/components/connections/PlexSkeleton';
import { ServiceRowGhost } from '@/components/connections/pass/PassGhosts';
import RowsGroup from '@/components/connections/RowsGroup';
import { SERVICE_ROWS } from '@/components/connections/serviceRows';
import { PULSE } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { CONNECTIONS_COPY } from '@/lib/connections/copy';
import { WELCOME_COPY } from '@/lib/welcome/copy';
import type { WelcomeDevice } from '../../_data/loadWelcome';
import { historySlotClass } from '../viewportFit';
import { ComputerCardGhost } from './ComputerCard';

/** The groups' column */
export const HISTORY_GROUPS = 'flex flex-col gap-8';
/** Under Streaming services' heading: the rows, the note and More */
export const HISTORY_ROWS = 'flex flex-col gap-4';

/** A row before the order is read: nothing named (`ServiceRowGhost`) */
const ROW_GHOST = <ServiceRowGhost />;
/** The extension's line, above the groups (`HistoryChromiumPanel`) */
const EXTENSION_NOTE = <ExtensionStatusSkeleton />;
const MORE = cn('block h-9 w-36 rounded-full', GHOST_FILL);
/** More services' row, under the services shown */
export const HISTORY_MORE = 'flex justify-center pt-1';
/** The services shown before More: the answer's, from the same words */
const SHOWN = WELCOME_COPY.history.shown;
const SHOWN_KEYS = Array.from({ length: SHOWN }, (_, index) => index);

/**
 * The Media server group (Plex) before it streams in, as Settings draws
 * it (`PlexSkeleton`: the heading once, Plex's row ghost)
 */
export function PlexGroupGhost({
  pulse = false,
}: Readonly<{ pulse?: boolean }>) {
  return <PlexSkeleton className={pulse ? PULSE : undefined} />;
}

/** The services' group in the static shell, for the device on `<html>` */
const SHELL = {
  // The groups' own gap, as the extension's line stands apart above them
  chromium: 'hidden flex-col gap-8 [html[data-welcome-device=chromium]_&]:flex',
  elsewhere: '[html[data-welcome-device=chromium]_&]:hidden',
} as const;

const CHROMIUM_GROUP = (
  <>
    {EXTENSION_NOTE}
    <RowsGroup title={CONNECTIONS_COPY.groups.streaming}>
      <div className={HISTORY_ROWS}>
        <div className={SERVICE_ROWS}>
          {SHOWN_KEYS.map((key) => (
            <div className={historySlotClass(key, SHOWN)} key={key}>
              {ROW_GHOST}
            </div>
          ))}
        </div>
        <div className={HISTORY_MORE}>
          <span className={MORE} />
        </div>
      </div>
    </RowsGroup>
  </>
);

function ElsewhereGroup({
  device,
}: Readonly<{ device?: 'computer' | 'phone' }>) {
  return (
    <RowsGroup title={CONNECTIONS_COPY.groups.streaming}>
      <ComputerCardGhost device={device} />
    </RowsGroup>
  );
}

/**
 * Bring in your history's groups before they stream in, as Settings →
 * Connected apps draws them: on desktop Chromium the rows the viewport
 * fits and More (`HistoryChromiumPanel`; passes, known only once read, aren't
 * guessed), elsewhere the card that says to
 * connect on a computer; then Plex. Without `device` (the static shell) the
 * one for the device on `<html>`. `pulse` where it stands alone (the step's
 * own fallback); the page's skeleton pulses as one.
 */
export default function HistoryGhost({
  device,
  pulse = false,
}: Readonly<{ device?: WelcomeDevice; pulse?: boolean }>) {
  const ghostClass = cn(HISTORY_GROUPS, pulse && PULSE);
  const services =
    device === undefined ? (
      <>
        <div className={SHELL.chromium}>{CHROMIUM_GROUP}</div>
        <div className={SHELL.elsewhere}>
          <ElsewhereGroup />
        </div>
      </>
    ) : device === 'chromium' ? (
      CHROMIUM_GROUP
    ) : (
      <ElsewhereGroup device={device} />
    );
  return (
    <div
      aria-hidden={pulse || undefined}
      className={ghostClass}
      data-placeholder="welcome-history"
    >
      {services}
      <PlexGroupGhost />
    </div>
  );
}
