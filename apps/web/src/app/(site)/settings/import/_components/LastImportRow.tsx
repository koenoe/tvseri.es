import { plural } from '@tvseri.es/utils';
import Button from '@/components/ui/button/Button';
import { CARD_SURFACE } from '@/components/ui/card/cardStyles';
import {
  clockGlyph,
  downloadGlyph,
  showGlyph,
  undoGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';

import LocalMoment from '../../_components/LocalMoment';
import type { UndoableImport } from '../_lib/lastImport';
import ArrivalFlash from './ArrivalFlash';
import { META_ITEM, META_ROW } from './styles';

const ADDED_ROW = `${META_ROW} text-white/60`;

/** The row's anchor (`LAST_IMPORT_HREF` in lib/watchSource/look) */
const LAST_IMPORT_ID = 'last-import';

/**
 * "Your last import · 1,834 episodes added · Imported today at 21:14 ·
 * Undo import" for an import that isn't on screen as a result (it stopped,
 * was left, or ran before a reload). Built from the
 * result's quiet "Undo import" and the undone card's surface.
 */
/** A card with a row's padding: one line of its own, 24 by 16 */
const ROW = cn(
  'relative grid scroll-mt-24 grid-cols-[16px_minmax(0,1fr)] items-start gap-x-4 gap-y-2 px-6 py-4 md:grid-cols-[16px_minmax(0,1fr)_auto] md:items-center',
  CARD_SURFACE,
);

export default function LastImportRow({
  last,
  onUndo,
  undoing,
}: Readonly<{
  last: UndoableImport;
  onUndo: () => void;
  undoing: boolean;
}>) {
  const added = `${plural(last.written, 'episode')} added`;
  const label = undoing ? 'Undoing…' : 'Undo import';
  return (
    // `#last-import`: History's CSV tag lands here, ringed once
    <div className={ROW} id={LAST_IMPORT_ID}>
      <ArrivalFlash id={LAST_IMPORT_ID} />
      <Icon
        className="text-white/60 max-md:mt-1"
        glyph={downloadGlyph}
        size={16}
      />
      <span className="flex min-w-0 flex-col gap-1">
        <b className="text-body-sm font-semibold">Your last import</b>
        <span className={ADDED_ROW}>
          <span className={META_ITEM}>
            <Icon glyph={showGlyph} size={13} />
            {added}
          </span>
          <span className={META_ITEM}>
            <Icon glyph={clockGlyph} size={13} />
            <LocalMoment at={last.createdAt} prefix="Imported " style="at" />
          </span>
        </span>
      </span>
      <Button
        className="justify-self-start has-[>svg:first-child]:pl-4 max-md:col-start-2 max-md:-ml-4"
        icon={undoGlyph}
        onClick={onUndo}
        pending={undoing}
        variant="quiet"
      >
        {label}
      </Button>
    </div>
  );
}
