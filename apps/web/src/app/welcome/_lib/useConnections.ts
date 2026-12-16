'use client';

import { use } from 'react';

import type { WelcomeConnections } from './types';

/** The member's connections, unwrapped once they stream in (`use`) */
export default function useConnections(
  source: WelcomeConnections | Promise<WelcomeConnections>,
): WelcomeConnections {
  return 'then' in source ? use(source) : source;
}
