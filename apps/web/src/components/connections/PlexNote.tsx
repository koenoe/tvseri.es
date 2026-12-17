import { GROUP_NOTE_CLASS } from '@/components/connections/layout';
import { tagGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { PLEX_WORDS } from '@/lib/connections/plexWords';

/**
 * What Plex needs, in the Media server heading: the extension line's look.
 * The tag: a pass that's paid for, where the lock and the star already
 * mean private and rated elsewhere on the site.
 */
export default function PlexNote() {
  return (
    <p className={GROUP_NOTE_CLASS}>
      <Icon glyph={tagGlyph} size={14} />
      {PLEX_WORDS.note}
    </p>
  );
}
