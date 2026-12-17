'use client';

import type { UnresolvedGroup } from '@tvseri.es/schemas';
import { useTransition } from 'react';
import ConfirmRow from '@/components/connections/ConfirmRow';
import { useConnectedService } from '@/components/connections/ServiceContext';
import useConfirm from '@/components/connections/useConfirm';
import { showToast } from '@/components/ui/toast/showToast';
import { appErrorText } from '@/lib/connections/appState';
import {
  skipAllQuestion,
  skippedAllToast,
} from '@/lib/connections/review/words';
import { PROBLEM_ITEM_WORDS } from '@/lib/import/problemWords';
import SkipAll from '../../_components/problems/SkipAll';
import { skipAllEntries } from '../reviewActions';

/**
 * Skip can't be undone, so the first press asks in a confirm row. `onSkipped`
 * places focus before the row (and maybe the group) leaves.
 */
export default function SkipAllButton({
  group,
  groupName,
  onSkipped,
}: Readonly<{
  group: UnresolvedGroup;
  groupName: string;
  onSkipped: (closed: number) => void;
}>) {
  const { id, name } = useConnectedService();
  const { ask, asking, cancel, close, trigger } = useConfirm<'skip'>();
  const [pending, startTransition] = useTransition();
  const askSkip = () => ask('skip');
  const skipTrigger = trigger('skip');
  const skipAll = () =>
    startTransition(async () => {
      const result = await skipAllEntries(id, group);
      if (!result.ok) {
        showToast({ title: appErrorText(name)[result.error], tone: 'error' });
        return;
      }
      onSkipped(result.data.closed);
      close();
      showToast({
        title: skippedAllToast(result.data.closed),
      });
    });
  const question = skipAllQuestion(groupName);
  if (!asking) {
    return (
      <SkipAll groupName={groupName} onClick={askSkip} ref={skipTrigger} />
    );
  }
  // The confirm row Disconnect uses, on its own line under the header. It
  // rises in but leaves at once: fading out, it would hold the header's
  // container full width, so the returning button would drop a line and
  // jump back up after the fade.
  return (
    <div data-asking="">
      <ConfirmRow
        confirm={PROBLEM_ITEM_WORDS.skipAll}
        onCancel={cancel}
        onConfirm={skipAll}
        pending={pending}
        tone="danger"
      >
        {question}
      </ConfirmRow>
    </div>
  );
}
