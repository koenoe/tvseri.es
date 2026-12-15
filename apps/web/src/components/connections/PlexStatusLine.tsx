import AppStatus from '@/components/connections/AppStatus';
import LocalMoment from '@/components/connections/LocalMoment';
import CrossFade from '@/components/motion/CrossFade';
import { STATE_DOT } from '@/lib/connections/appState';
import { STATUS_TEXT } from '@/lib/connections/plexCopy';
import type { PlexState } from '@/lib/connections/plexState';

export default function PlexStatusLine({
  lastReceivedAt,
  state,
}: Readonly<{ lastReceivedAt: number | null; state: PlexState }>) {
  const receiving = state === 'on';
  return (
    <CrossFade swapKey={state}>
      <AppStatus dot={STATE_DOT[state]} tone={receiving ? 'strong' : 'quiet'}>
        {STATUS_TEXT[state]}
        {receiving && lastReceivedAt !== null ? (
          <LocalMoment at={lastReceivedAt} style="at" />
        ) : null}
      </AppStatus>
    </CrossFade>
  );
}
