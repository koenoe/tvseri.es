'use client';

import type { ConnectionService } from '@tvseri.es/schemas';

import Button from '@/components/ui/button/Button';
import { refreshGlyph } from '@/components/ui/icon/glyphs';
import cn from '@/lib/cn';

import { useAppOpen } from './AppsAccordion';
import { useManualSync } from './ManualSyncContext';

/**
 * Above the header row's toggle reach (`APP_TOGGLE_REACH_CLASS`), the
 * toggle's height; on a phone-wide card only its icon, so it fits beside
 * the pills
 */
const BUTTON = 'relative z-10 h-8 gap-1.5 px-3 max-md:w-8 max-md:px-0';
const LABEL = 'max-md:sr-only';

/**
 * A manual-sync service's main action on its closed card: Sync now. It syncs
 * through the extension when it can; otherwise (the first sync, which asks
 * How far back, or an extension to add or update) it opens the card on what
 * that needs. Hidden while the card is open, its room kept: the open card's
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
  const direct = manual.extension === 'present' && !first;
  const press = () => {
    if (direct) {
      manual.sync(null);
      return;
    }
    show();
  };
  const classes = cn(BUTTON, open && 'invisible');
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
      <span className={LABEL}>Sync now</span>
    </Button>
  );
}
