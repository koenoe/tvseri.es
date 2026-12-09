import { OFFLINE_SCENE } from '@tvseri.es/constants';
import type { ReactNode } from 'react';

import ErrorState from './ErrorState';
import { TEST_CARD } from './offlineStill';

/**
 * Offline: on the CSS test card (the still couldn't load). The error boundary
 * also retries by itself when the browser is back online.
 */
export default function OfflineView({
  header,
  retry,
}: Readonly<{ header?: ReactNode; retry: ReactNode }>) {
  return (
    <ErrorState
      actions={retry}
      body={OFFLINE_SCENE.body}
      code={OFFLINE_SCENE.code}
      header={header}
      kicker={OFFLINE_SCENE.kicker}
      still={TEST_CARD}
      title={OFFLINE_SCENE.title}
    />
  );
}
