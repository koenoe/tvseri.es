'use client';

import { useState } from 'react';

/**
 * Whether a pass's face changed since its first render: a face that just
 * turned to Sync now or to a fix rings it once (`FlashRing`), one drawn
 * with the page doesn't
 */
export default function useFreshZone<Zone>(zone: Zone): boolean {
  const [seen, setSeen] = useState({ fresh: false, zone });
  if (seen.zone !== zone) {
    setSeen({ fresh: true, zone });
  }
  return seen.fresh || seen.zone !== zone;
}
