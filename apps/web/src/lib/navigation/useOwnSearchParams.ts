'use client';

import {
  type ReadonlyURLSearchParams,
  usePathname,
  // biome-ignore lint/style/noRestrictedImports: the one wrapper around it
  useSearchParams,
} from 'next/navigation';
import { useState } from 'react';

/**
 * `useSearchParams` for a page's own query. Next keeps the last pages
 * mounted but hidden (React Activity, its back/forward cache), and
 * `useSearchParams` hands every one of them the URL the router shows now.
 * While another page shows (`isOwn` says no to its pathname), this keeps
 * the query this page last had, so a hidden page changes nothing and comes
 * back as it was left. `isOwn` is explicit, never the pathname a component
 * first rendered at: a subtree can stream in while its page is already
 * hidden.
 */
export default function useOwnSearchParams(
  isOwn: (pathname: string) => boolean,
): ReadonlyURLSearchParams {
  const query = useSearchParams();
  const own = isOwn(usePathname());
  const [kept, setKept] = useState(query);
  if (own && kept !== query) {
    setKept(query);
  }
  return own ? query : kept;
}
