'use client';

import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const getServerSupport = () => null;

/**
 * Whether this browser can make a passkey: `null` on the server and in the
 * hydration pass (the server can't know), then the browser's answer, which
 * doesn't change while the page is open
 */
export const useWebAuthnSupport = (): boolean | null =>
  useSyncExternalStore(subscribe, browserSupportsWebAuthn, getServerSupport);
