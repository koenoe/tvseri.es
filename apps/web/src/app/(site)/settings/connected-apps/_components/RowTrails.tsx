'use client';

import type { ConnectionStatus } from '@tvseri.es/schemas';
import { type MouseEvent, useCallback } from 'react';
import type { ExtensionCheck } from '@/lib/extension/extension';
import type { PlexState } from '../../_lib/plexState';
import { plexTrail, serviceTrail } from '../_lib/rowTrail';
import type { ServiceState } from '../_lib/serviceState';
import { useAppRow } from './AppsAccordion';
import RowTrailView from './RowTrailView';
import { useLiveReviewCount } from './reviewCount';
import { useConnectedService } from './ServiceContext';
import useWeekTotal from './useWeekTotal';

/**
 * A service row's right side. Its next step opens the row: Connect again
 * goes straight to the code where the extension can take it (else the row
 * points at Add to Chrome or Update); Sync now points at the body's, under
 * How far back, which the first sync asks first.
 */
export function ServiceRowTrail({
  extension,
  onConnect,
  state,
  sync,
  syncNow,
  toReview,
  weekMarks,
}: Readonly<{
  extension: ExtensionCheck;
  onConnect: () => void;
  state: ServiceState;
  sync: ConnectionStatus['sync'];
  syncNow: boolean;
  /** The server's open review entries; undefined before a link */
  toReview: number | undefined;
  weekMarks: ReadonlyArray<number>;
}>) {
  const { id, name } = useConnectedService();
  const { open, reveal } = useAppRow(id);
  const review = useLiveReviewCount(id, toReview, sync) ?? 0;
  const week = useWeekTotal(weekMarks);
  const trail = serviceTrail({ open, review, state, sync, syncNow, week });
  const connectsHere =
    trail.kind === 'action' &&
    trail.action === 'connect-again' &&
    extension === 'present';
  const onAction = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      reveal(event.currentTarget, !connectsHere);
      if (connectsHere) {
        onConnect();
      }
    },
    [connectsHere, onConnect, reveal],
  );
  return <RowTrailView name={name} onAction={onAction} trail={trail} />;
}

/** The Plex row's right side: Create a new URL points at the body's New URL */
export function PlexRowTrail({
  state,
  weekMarks,
}: Readonly<{ state: PlexState; weekMarks: ReadonlyArray<number> }>) {
  const { open, reveal } = useAppRow('plex');
  const week = useWeekTotal(weekMarks);
  const trail = plexTrail({ open, state, week });
  const onAction = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => reveal(event.currentTarget, true),
    [reveal],
  );
  return <RowTrailView name="Plex" onAction={onAction} trail={trail} />;
}
