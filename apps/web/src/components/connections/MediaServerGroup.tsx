import type { ReactNode } from 'react';

import { CONNECTIONS_COPY } from '@/lib/connections/copy';

import AppGroup from './AppGroup';
import PlexNote from './PlexNote';

/** What Plex needs: always the same */
const PLEX_NOTE = <PlexNote />;

/** Connected apps' Media server group: Plex's card under its heading */
export default function MediaServerGroup({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <AppGroup note={PLEX_NOTE} title={CONNECTIONS_COPY.groups.mediaServer}>
      {children}
    </AppGroup>
  );
}
