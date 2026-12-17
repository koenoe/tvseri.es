import type { ReactNode } from 'react';

import { CONNECTIONS_COPY } from '@/lib/connections/copy';
import PlexNote from './PlexNote';
import RowsGroup from './RowsGroup';
import { SERVICE_ROWS } from './serviceRows';

/** What Plex needs: always the same */
const PLEX_NOTE = <PlexNote />;

/**
 * Media server (`passes-spec` §1.7, p2): its heading with what Plex needs,
 * then Plex's row, in the services' list look. Only while Plex isn't
 * linked: linked, it is a pass in the wallet.
 */
export default function MediaServerGroup({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <RowsGroup note={PLEX_NOTE} title={CONNECTIONS_COPY.groups.mediaServer}>
      <div className={SERVICE_ROWS}>{children}</div>
    </RowsGroup>
  );
}
