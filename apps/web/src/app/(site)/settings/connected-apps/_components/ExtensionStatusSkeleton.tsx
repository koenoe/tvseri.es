import { extensionGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';

import LineSkeleton from '../../_components/LineSkeleton';
import { GROUP_NOTE_CLASS } from './layout';

/** The status line's shape while its hole streams: icon, name, a bar */
export default function ExtensionStatusSkeleton() {
  return (
    <p aria-hidden="true" className={GROUP_NOTE_CLASS}>
      <Icon glyph={extensionGlyph} size={14} />
      <span className="min-w-0 truncate">
        Chrome extension · <LineSkeleton className="w-40" />
      </span>
    </p>
  );
}
