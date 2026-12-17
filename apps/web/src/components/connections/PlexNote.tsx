import { PLEX_WORDS } from '@/lib/connections/plexWords';

/** What Plex needs, beside the Media server heading: a quiet badge */
export default function PlexNote() {
  return (
    <span className="flex h-6 shrink-0 items-center rounded-full bg-white/8 px-2.5 text-caption whitespace-nowrap text-white/85">
      {PLEX_WORDS.note}
    </span>
  );
}
