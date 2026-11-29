'use client';

import { useSyncExternalStore } from 'react';

const subscribe = (onChange: () => void) => {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
};
const isHidden = () => document.hidden;
const neverHidden = () => false;

/** Whether the tab is hidden (another tab, a minimised window); never on the server */
export default function usePageHidden(): boolean {
  return useSyncExternalStore(subscribe, isHidden, neverHidden);
}
