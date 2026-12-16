'use client';

import useOnline from '@/components/ui/error/useOnline';
import { historyGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';

/**
 * Offline: the welcome says so once, over the action bar (part of the bar,
 * so the toast rises above it too). At the foot, never over the step's head,
 * and the step doesn't move. The status region stays mounted and only its
 * words change, so screen readers announce them; empty, it takes no room
 * in the bar (`empty:absolute`).
 */
export default function OfflineLine({ text }: Readonly<{ text: string }>) {
  const online = useOnline();
  return (
    <div
      className="flex w-full justify-center empty:absolute md:basis-full"
      role="status"
    >
      {online ? null : (
        <div className="inline-flex max-w-[min(560px,100%)] items-center gap-2 rounded-14 bg-ground-deep/90 px-3.5 py-2 text-caption text-white/80 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] backdrop-blur-md sm:rounded-full">
          <Icon
            className="shrink-0 text-white/60"
            glyph={historyGlyph}
            size={14}
          />
          <span>{text}</span>
        </div>
      )}
    </div>
  );
}
