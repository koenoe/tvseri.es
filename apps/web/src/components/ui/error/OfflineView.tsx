import { ERROR_SCENES } from '@tvseri.es/constants';
import type { ReactNode } from 'react';

import ErrorState from './ErrorState';
import { TEST_CARD } from './stills';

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
      body={ERROR_SCENES.offline.body}
      code={ERROR_SCENES.offline.code}
      header={header}
      kicker={ERROR_SCENES.offline.kicker}
      still={TEST_CARD}
      title={ERROR_SCENES.offline.title}
    />
  );
}
