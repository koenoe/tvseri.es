'use client';

import { sinceText } from '@/lib/connections/passWords';
import { useLoadedNow } from '@/lib/format/useLoadedNow';

/** Until the browser knows its own day: the line's room, nothing in it */
export const SINCE_ROOM = (
  <span aria-hidden="true" className="invisible">
    From August 19, 2026 to today.
  </span>
);

/**
 * How far back a first sync reads, "From {day} to today.": the day is the
 * viewer's, so the server draws only its room. The run on the pass's face
 * and its page's How far back say it alike.
 */
export default function SinceText({
  since,
}: Readonly<{ since: Readonly<{ at: number | null; line: string }> }>) {
  return useLoadedNow() === null ? SINCE_ROOM : sinceText(since);
}
