import type { AppConnectionCard } from '@tvseri.es/schemas';

import { eyeGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import LocalMoment from '../LocalMoment';

/**
 * What was last watched, in one line, where the pass's face has no room for
 * the poster: "Last watched · Severance · Today, 11:14" (signed out),
 * "Last scrobble · …" (Plex paused)
 */
export default function LastLine({
  className,
  last,
}: Readonly<{
  className?: string;
  last: NonNullable<AppConnectionCard['lastWatched']>;
}>) {
  const classes = cn(
    'flex min-w-0 items-center gap-2 text-meta text-white/85',
    className,
  );
  return (
    <p className={classes}>
      <Icon className="flex-none" glyph={eyeGlyph} size={13} />
      <span className="truncate">
        {last.heading} · {last.title} ·{' '}
        <LocalMoment at={last.at.at} style={last.at.style} />
      </span>
    </p>
  );
}
