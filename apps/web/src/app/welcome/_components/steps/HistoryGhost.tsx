import AppGroup from '@/components/connections/AppGroup';
import AppHeaderGhost, {
  APP_CARD_GHOST_CLASS,
} from '@/components/connections/AppHeaderGhost';
import ExtensionStatusSkeleton from '@/components/connections/ExtensionStatusSkeleton';
import MediaServerGroup from '@/components/connections/MediaServerGroup';
import PlexSkeleton from '@/components/connections/PlexSkeleton';
import { PULSE, TextLine } from '@/components/ui/ghost/ghosts';
import { GHOST_FILL } from '@/components/ui/row/RowGhosts';
import cn from '@/lib/cn';
import { CONNECTIONS_COPY } from '@/lib/connections/copy';
import { WELCOME_COPY } from '@/lib/welcome/copy';
import type { WelcomeDevice } from '../../_data/loadWelcome';
import { historySlotClass } from '../viewportFit';
import { ComputerCardGhost } from './ComputerCard';

/** The groups' column, and Plex's group under a rule (`WelcomePlex`) */
export const HISTORY_GROUPS = 'flex flex-col gap-8';
export const PLEX_GROUP = 'border-t border-white/8 pt-8';

/** A card's place is its status order, not known yet: its name is a line */
const NAME = <TextLine className="text-title-3" width="w-32" />;
const NO_PILLS: ReadonlyArray<string> = [];
const EXTENSION_NOTE = <ExtensionStatusSkeleton />;
const MORE = cn('block h-9 w-36 rounded-full', GHOST_FILL);
/** More services' row, under the services shown */
export const HISTORY_MORE = 'flex justify-center pt-1';
/** The services shown before More: the answer's, from the same words */
const SHOWN = WELCOME_COPY.history.shown;
const SHOWN_KEYS = Array.from({ length: SHOWN }, (_, index) => index);

/**
 * The Media server group (Plex) before it streams in: Settings' heading and
 * Plex's card ghost (`PlexSkeleton`)
 */
export function PlexGroupGhost({
  pulse = false,
}: Readonly<{ pulse?: boolean }>) {
  const groupClass = cn(PLEX_GROUP, pulse && PULSE);
  return (
    <div aria-hidden={pulse || undefined} className={groupClass}>
      <MediaServerGroup>
        <PlexSkeleton />
      </MediaServerGroup>
    </div>
  );
}

/** The services' group in the static shell, for the device on `<html>` */
const SHELL = {
  chromium: 'hidden [html[data-welcome-device=chromium]_&]:block',
  elsewhere: '[html[data-welcome-device=chromium]_&]:hidden',
} as const;

const CHROMIUM_GROUP = (
  <AppGroup note={EXTENSION_NOTE} title={CONNECTIONS_COPY.groups.streaming}>
    {SHOWN_KEYS.map((key) => (
      <div className={historySlotClass(key, SHOWN)} key={key}>
        <div className={APP_CARD_GHOST_CLASS}>
          <AppHeaderGhost name={NAME} pills={NO_PILLS} />
        </div>
      </div>
    ))}
    <div className={HISTORY_MORE}>
      <span className={MORE} />
    </div>
  </AppGroup>
);

function ElsewhereGroup({
  device,
}: Readonly<{ device?: 'computer' | 'phone' }>) {
  return (
    <AppGroup note={null} title={CONNECTIONS_COPY.groups.streaming}>
      <ComputerCardGhost device={device} />
    </AppGroup>
  );
}

/**
 * Bring in your history's groups before they stream in, as Settings →
 * Connected apps draws them: on desktop Chromium the services the viewport
 * fits and More (`HistoryChromiumPanel`), elsewhere the card that says to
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
