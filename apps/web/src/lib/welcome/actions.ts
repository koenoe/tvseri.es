'use server';

import type { WelcomeUpdate } from '@tvseri.es/schemas';

import { cookieViewer } from '@/auth/viewerContext';
import { apiFailure } from '@/lib/actions/apiFailure';
import { type ActionResult, actionError, okResult } from '@/lib/actions/result';

import { stampWelcomeFor } from './account';

async function stamp(update: WelcomeUpdate): Promise<ActionResult> {
  const ctx = await cookieViewer();
  if (!ctx) {
    return actionError('unauthenticated');
  }
  try {
    await stampWelcomeFor(ctx, update);
    return okResult(undefined);
  } catch (error) {
    return apiFailure('settings', error);
  }
}

/**
 * The welcome's username step, kept as generated: the cookie's adapter over
 * `stampWelcomeFor` (a changed one is stamped by the profile save itself)
 */
export async function keepUsername(): Promise<ActionResult> {
  return stamp({ usernameChosen: true });
}

/**
 * Home's setup card closed (`SetupClosable`): stamps `welcomeDismissedAt`
 * once so Finish setting up stays hidden on Home and Profile overview.
 * `dismissed: false` is the close's Undo: the card is back.
 */
export async function dismissWelcome(
  dismissed: boolean = true,
): Promise<ActionResult> {
  // No refresh: the card closed (or came back) where it was pressed
  return stamp({ dismissed });
}

/**
 * Home's "first sync done" closed: one that finishes later shows again. No
 * refresh either; the sync note has its place from the next visit on
 */
export async function closeFirstSync(): Promise<ActionResult> {
  return stamp({ firstSyncClosed: true });
}
