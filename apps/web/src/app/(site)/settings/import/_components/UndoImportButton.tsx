import Button from '@/components/ui/button/Button';
import { undoGlyph } from '@/components/ui/icon/glyphs';

/** Where an Undo is: not asked, running, or past three minutes (`pollUntilUndone`) */
export type UndoProgress = 'idle' | 'undoing' | 'slow';

export const undoProgress = (undoing: boolean, slow: boolean): UndoProgress =>
  undoing ? (slow ? 'slow' : 'undoing') : 'idle';

const LABEL: Readonly<Record<UndoProgress, string>> = {
  idle: 'Undo import',
  // true while it runs and once it lands (the spinner says it still runs);
  // short enough for a phone's row, where a longer line was cut off
  slow: 'Check back later',
  undoing: 'Undoing…',
};

/** The quiet Undo import of the result and of Your last import */
export default function UndoImportButton({
  className,
  onUndo,
  undo,
}: Readonly<{
  className?: string;
  onUndo: () => void;
  undo: UndoProgress;
}>) {
  return (
    <Button
      className={className}
      icon={undoGlyph}
      onClick={onUndo}
      pending={undo !== 'idle'}
      variant="quiet"
    >
      {LABEL[undo]}
    </Button>
  );
}
