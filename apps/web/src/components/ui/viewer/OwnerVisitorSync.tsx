'use client';

import { useParams } from 'next/navigation';
import { useLayoutEffect } from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';

import { adoptSheet } from '@/lib/viewer/adoptSheet';
import { profileRole } from '@/lib/viewer/profileRole';

import { OWNER_VISITOR_SHEET, VISITOR_RULE } from './ownerVisitorRule';

/**
 * Keeps the owner/visitor placeholder rule right across client navigations
 * (the pre-paint script only runs on a hard load): before the browser paints
 * the new shell, the rule follows the profile in the URL. Renders nothing.
 */
export default function OwnerVisitorSync() {
  const { username } = useParams<{ username?: string }>();
  useLayoutEffect(() => {
    const page = username ? decodeURIComponent(username) : null;
    const viewer = readDisplayUsername(document.cookie);
    const visitor = page !== null && profileRole(page, viewer) === 'visitor';
    adoptSheet(OWNER_VISITOR_SHEET, visitor ? VISITOR_RULE : '');
  }, [username]);
  return null;
}
