import LineSkeleton from '@/components/connections/LineSkeleton';
import {
  EXTENSION_NOTE_CLASS,
  EXTENSION_NOTE_DOT,
  EXTENSION_NOTE_ICON,
  EXTENSION_NOTE_TEXT,
} from '@/components/connections/layout';
import { extensionGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';

const TEXT = cn(EXTENSION_NOTE_TEXT, 'truncate');

/** The extension's note before its answer: the line's own rows (`ExtensionStatusLine`) */
export default function ExtensionStatusSkeleton() {
  return (
    <p aria-hidden="true" className={EXTENSION_NOTE_CLASS}>
      <span className={EXTENSION_NOTE_ICON}>
        <Icon glyph={extensionGlyph} size={14} />
      </span>
      <span className={TEXT}>
        Chrome extension
        <span className={EXTENSION_NOTE_DOT}> · </span>
        {/* its own line box, as the answer's words are */}
        <span>
          <LineSkeleton className="w-40" />
        </span>
      </span>
    </p>
  );
}
