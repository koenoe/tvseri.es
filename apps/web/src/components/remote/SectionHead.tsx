import Icon from '@/components/ui/icon/Icon';
import type { Glyph } from '@/components/ui/icon/types';

/**
 * A section's head after a rule (the Admin row, a Season): its icon, the
 * overline title and the note on the right. Drawn for the eye; the row it
 * heads carries the same words for screen readers.
 */
export default function SectionHead({
  glyph,
  note,
  noteId,
  title,
}: Readonly<{
  glyph: Glyph;
  note?: string;
  /** The note's id, when the row is described by it */
  noteId?: string;
  title: string;
}>) {
  return (
    <div
      aria-hidden
      className="flex items-center gap-1.5 border-rk-line border-t px-1 pt-2 text-overline text-rk-w64 uppercase"
    >
      <Icon glyph={glyph} size={13} />
      <span>{title}</span>
      {note ? (
        <span
          className="ml-auto text-caption normal-case tracking-normal"
          id={noteId}
        >
          {note}
        </span>
      ) : null}
    </div>
  );
}
