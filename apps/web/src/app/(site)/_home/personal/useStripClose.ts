import { useCallback, useState } from 'react';

import useCloseSlide from '@/components/motion/useCloseSlide';
import { showToast } from '@/components/ui/toast/showToast';
import { SAVE_FAILED } from '@/lib/actions/saveFailed';
import { closeFirstSync } from '@/lib/welcome/actions';

/**
 * The × of a first sync's strip, once that sync is done (`finished`: which
 * one, null while there's nothing to close): it goes at once, for good, and
 * comes back when that didn't save. Another one done later the same day
 * shows again.
 */
export default function useStripClose(finished: string | null) {
  const [closed, setClosed] = useState<string | null>(null);
  const open = finished === null || finished !== closed;
  const { box, closing } = useCloseSlide(open);
  const close = useCallback(async () => {
    closing();
    setClosed(finished);
    const saved = await closeFirstSync().catch(() => null);
    if (!saved?.ok) {
      setClosed(null);
      showToast({ title: SAVE_FAILED, tone: 'error' });
    }
  }, [closing, finished]);
  return { box, close: finished === null ? null : close, open };
}
