import LineSkeleton from '@/components/connections/LineSkeleton';
import { GROUP_NOTE_CLASS } from '@/components/connections/layout';
import { extensionGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';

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
