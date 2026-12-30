'use client';

import type { AppSetup } from '@tvseri.es/schemas';
import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useState,
} from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';
import ClosableBlock from '@/components/motion/ClosableBlock';
import useCloseSlide from '@/components/motion/useCloseSlide';
import { showToast } from '@/components/ui/toast/showToast';
import { SAVE_FAILED } from '@/lib/actions/saveFailed';
import { dismissWelcome } from '@/lib/welcome/actions';
import { persistSetupHint, setupHintOf } from '@/lib/welcome/setupHint';

/** The card's × presses this (`SetupCloseButton`) */
const CloseContext = createContext<(() => void) | null>(null);

export const useSetupClose = () => use(CloseContext);

const keepHint = (setup: AppSetup | null) =>
  persistSetupHint(readDisplayUsername(document.cookie), setupHintOf(setup));

/**
 * Finish setting up with its close (`passes-spec` §1.9): the × closes setup
 * for good at once (`dismissWelcome`), the card leaving as what's under it
 * slides up on `move`, and a toast offers Undo, which brings the card back
 * as the gap opens. A close or an Undo that didn't save puts the card back as
 * it was and says so.
 * The next visit's first paint follows (`persistSetupHint`).
 */
export default function SetupClosable({
  children,
  className,
  setup,
}: Readonly<{ children: ReactNode; className?: string; setup: AppSetup }>) {
  const [open, setOpen] = useState(true);
  const { box, closing } = useCloseSlide(open);
  const reopen = useCallback(() => {
    setOpen(true);
    keepHint(setup);
  }, [setup]);
  const leave = useCallback(() => {
    closing();
    setOpen(false);
    keepHint(null);
  }, [closing]);
  const close = useCallback(() => {
    leave();
    const saved = dismissWelcome(true).catch(() => null);
    // After the close is in, so an early Undo never lands first
    const undo = async () => {
      reopen();
      // A close that never saved leaves nothing to undo
      if (!(await saved)?.ok) return;
      const undone = await dismissWelcome(false).catch(() => null);
      if (!undone?.ok) {
        leave();
        showToast({ title: SAVE_FAILED, tone: 'error' });
      }
    };
    const toast = showToast({
      action: { label: setup.close.undo, onClick: undo },
      title: setup.close.toast,
    });
    void saved.then((result) => {
      if (!result?.ok) {
        reopen();
        showToast({ id: toast, title: SAVE_FAILED, tone: 'error' });
      }
    });
  }, [leave, reopen, setup]);
  return (
    <CloseContext value={close}>
      <ClosableBlock box={box} className={className} open={open}>
        {children}
      </ClosableBlock>
    </CloseContext>
  );
}
