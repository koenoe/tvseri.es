'use client';

import cn from '@/lib/cn';
import type { LinkedPlexCard } from '@/lib/connections/plexPassView';
import { takeOwedFocus } from '../appToggleId';
import { OPTION_TITLE_CLASS } from '../layout';
import Switch from '../Switch';

/** Pressed where it was, it moves: focus goes with it (`oweFocus`) */
export const PLEX_PAUSE_ID = 'plex-pause';

/** An option's words beside its control: Plex's pause and whose plays count */
export const OPTION_TEXT = 'flex min-w-0 flex-1 flex-col gap-0.5';
export const OPTION_LINE = 'text-meta text-pretty text-white/80';

/**
 * Pause scrobbling: on a paused pass's face (`passes-spec` §1.1), else on
 * its page. Saved the moment it changes (`usePlexSettings`)
 */
export default function PlexPauseRow({
  className,
  onToggle,
  paused,
  words,
}: Readonly<{
  className?: string;
  onToggle: () => void;
  paused: boolean;
  words: LinkedPlexCard['options']['pause'];
}>) {
  const classes = cn('flex items-center gap-4', className);
  return (
    <div className={classes}>
      <span className={OPTION_TEXT}>
        <b className={OPTION_TITLE_CLASS}>{words.title}</b>
        <span className={OPTION_LINE}>{words.line}</span>
      </span>
      <Switch
        aria-label={words.title}
        checked={paused}
        id={PLEX_PAUSE_ID}
        onClick={onToggle}
        ref={takeOwedFocus}
      />
    </div>
  );
}
