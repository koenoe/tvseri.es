'use client';

import useOnline from '@/components/ui/error/useOnline';
import { historyGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';

/**
 * Offline: the welcome says so once, above the step (not on the opening).
 * The status region stays mounted and only its words change, so screen
 * readers announce them; online, it is out of sight and takes no room.
 */
export default function OfflineLine({
  hidden,
  text,
}: Readonly<{ hidden: boolean; text: string }>) {
  const online = useOnline();
  const shown = !hidden && !online;
  const regionClass = shown
    ? 'z-10 flex shrink-0 justify-center px-gutter pt-16 md:pt-20'
    : 'sr-only';
  return (
    <div className={regionClass} role="status">
      {shown ? (
        <div className="inline-flex max-w-[min(560px,100%)] items-center gap-2 rounded-14 bg-ground-deep/90 px-3.5 py-2 text-caption text-white/80 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] backdrop-blur-md sm:rounded-full">
          <Icon
            className="shrink-0 text-white/60"
            glyph={historyGlyph}
            size={14}
          />
          <span>{text}</span>
        </div>
      ) : null}
    </div>
  );
}
