'use client';

import { useRouter } from 'next/navigation';
import { useCallback } from 'react';

/**
 * The way out of the welcome to `next`: Set up later and Done leave as
 * things stand (the server's Finish setting up is already in the hint).
 * Setup closes for good on its card (`SetupClosable`).
 */
export default function useFinish(next: string) {
  const router = useRouter();
  const leave = useCallback(() => router.push(next), [next, router]);
  return { leave };
}
