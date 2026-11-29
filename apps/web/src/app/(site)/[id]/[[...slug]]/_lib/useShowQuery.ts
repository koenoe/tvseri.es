'use client';

import type { ReadonlyURLSearchParams } from 'next/navigation';

import useOwnSearchParams from '@/lib/navigation/useOwnSearchParams';

/**
 * The show page's own query (`?season`, `?episode`, `?history`, `?images`),
 * kept while the page is hidden: on a person page opened from the episode
 * modal, the hidden show page would read "no episode" and close the modal,
 * and Back would reopen it, grown from its tile, and leave it there, small.
 */
export default function useShowQuery(showId: number): ReadonlyURLSearchParams {
  return useOwnSearchParams(
    (pathname) => pathname.split('/')[1] === String(showId),
  );
}
