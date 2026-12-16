'use server';

import { refresh } from 'next/cache';
import { cookieViewer } from '@/auth/viewerContext';
import { type ActionResult, actionError, okResult } from '@/lib/actions/result';

import { stampWelcomeFor } from './account';

/**
 * The welcome's username step, kept as generated: the cookie's adapter over
 * `stampWelcomeFor` (a changed one is stamped by the profile save itself)
 */
export async function keepUsername(): Promise<ActionResult> {
  const ctx = await cookieViewer();
  if (!ctx) {
    return actionError('unauthenticated');
  }
  const result = await stampWelcomeFor(ctx, { usernameChosen: true });
  return result.ok ? okResult(undefined) : result;
}

/**
 * Explicitly finishes onboarding without connecting services: stamps
 * `welcomeDismissedAt` once so Finish setting up stays hidden on Home and
 * Profile overview.
 */
export async function dismissWelcome(): Promise<ActionResult> {
  const ctx = await cookieViewer();
  if (!ctx) {
    return actionError('unauthenticated');
  }
  const result = await stampWelcomeFor(ctx, { dismissed: true });
  if (result.ok) {
    refresh();
  }
  return result.ok ? okResult(undefined) : result;
}
