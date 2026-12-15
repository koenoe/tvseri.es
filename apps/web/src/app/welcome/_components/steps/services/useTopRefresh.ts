'use client';

import type { AppWelcomeTop } from '@tvseri.es/schemas';
import { useEffect } from 'react';

import type { WelcomeScope } from '@/lib/welcome/suggestionsQuery';

import { useRescope } from '../../../_lib/TilesContext';

/**
 * Once a services or region change has saved (`committed`), the grids move
 * to it and today's top series there comes back for the ground (riding on
 * the watching grid's first page, which the next step then has ready). On
 * the saved values, never the optimistic ones, so nothing races ahead of
 * the Server Actions' writes.
 */
export function useTopRefresh(
  committed: WelcomeScope,
  onTop: (top: AppWelcomeTop | null) => void,
) {
  const rescope = useRescope();
  const { region } = committed;
  const services = committed.services.join(',');

  useEffect(() => {
    let live = true;
    const ids = services ? services.split(',').map(Number) : [];
    void rescope({ region, services: ids }).then((fresh) => {
      if (live && fresh !== null) {
        onTop(fresh);
      }
    });
    return () => {
      live = false;
    };
  }, [onTop, region, rescope, services]);
}
