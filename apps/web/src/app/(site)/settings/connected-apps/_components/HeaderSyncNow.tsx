'use client';

import type { ConnectionService } from '@tvseri.es/schemas';

import Button from '@/components/ui/button/Button';
import { refreshGlyph } from '@/components/ui/icon/glyphs';
import cn from '@/lib/cn';

import { useAppOpen } from './AppsAccordion';
import { useManualSync } from './ManualSyncContext';

/**
 * Above the header row's toggle reach (`APP_TOGGLE_REACH_CLASS`), the
 * toggle's height. None on a phone-wide card: its pills fill the room beside
 * the toggle (a phone can't run the extension anyway), and the open card's
 * Sync now is there. Fades as the card opens, its room kept, so nothing
 * beside it moves
 */
const BUTTON =
  'relative z-10 h-8 gap-1.5 px-3 transition-opacity duration-200 ease-out max-md:hidden';

/**
 * A manual-sync service's main action on its closed card: Sync now. It syncs
 * through the extension when it can; otherwise (the first sync, which asks
 * How far back, an extension to add or update, ten minutes not yet up since
 * the last) it opens the card on what that needs. Hidden while the card is open, its room kept: the open card's
 * own Sync now is the one. None where the extension can't run.
 */
export default function HeaderSyncNow({
  app,
  first,
  syncing,
}: Readonly<{
  app: ConnectionService;
  /** No sync has run or been asked for: How far back comes first */
  first: boolean;
  /** A run waits or reads: the button shows it */
  syncing: boolean;
}>) {
  const manual = useManualSync();
  const { open, show } = useAppOpen(app);
  if (!manual || manual.extension === 'unsupported') {
    return null;
  }
  // Else the open card says what it waits for
  const direct =
    manual.extension === 'present' && !first && manual.againAt === null;
  const press = () => {
    if (direct) {
      manual.sync(null);
      return;
    }
    show();
  };
  const classes = cn(BUTTON, open && 'opacity-0');
  return (
    <Button
      aria-hidden={open || undefined}
      className={classes}
      icon={refreshGlyph}
      inert={open}
      onClick={press}
      pending={manual.pending || syncing}
      variant="tonal"
    >
      Sync now
    </Button>
  );
}
