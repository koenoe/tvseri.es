'use client';

import { useState } from 'react';

/**
 * Which way the flow last moved (1 forward, -1 back), for the page slide:
 * derived while rendering from the step's index, never in an effect.
 */
export default function useTravel(index: number): number {
  const [travel, setTravel] = useState({ direction: 1, index });
  if (travel.index === index) {
    return travel.direction;
  }
  const direction = index >= travel.index ? 1 : -1;
  setTravel({ direction, index });
  return direction;
}
