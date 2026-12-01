import { extensionGlyph, pendingGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import type { HandoffNote } from '../_lib/handoff';

/**
 * What the extension is doing with the code, under it: continue in its
 * popup, it closed, the link on its way, or why it failed. Its corners are
 * the icon chip's plus the padding (10 + 16). Said aloud by the pairing's
 * own status line, so it is drawn only.
 */
export default function HandoffBlock({
  note,
}: Readonly<{ note: Pick<HandoffNote, 'line' | 'pending' | 'title'> }>) {
  return (
    <div
      aria-hidden="true"
      className="grid grid-cols-[36px_minmax(0,1fr)] gap-x-3.5 gap-y-1 rounded-[26px] bg-black/20 px-5 py-4.5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)]"
    >
      <span className="row-span-2 flex size-9 items-center justify-center rounded-10 bg-white/8">
        <Icon glyph={note.pending ? pendingGlyph : extensionGlyph} size={18} />
      </span>
      <b className="text-body-sm font-semibold text-pretty">{note.title}</b>
      <span className="text-meta text-pretty text-white/80">{note.line}</span>
    </div>
  );
}
