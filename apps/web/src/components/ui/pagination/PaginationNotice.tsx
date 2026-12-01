'use client';

import type { PaginationStatus } from '@/lib/pagination/usePaginated';

const reload = () => {
  window.location.reload();
};

const NOTICE = 'mt-6 text-center text-body-sm text-white/60';

function Notice({
  onRetry,
  status,
}: Readonly<{ onRetry: () => unknown; status: PaginationStatus }>) {
  if (status === 'unauthorized') {
    return (
      <p className={NOTICE}>
        Your session has expired.{' '}
        <button
          className="underline hover:text-white"
          onClick={reload}
          type="button"
        >
          Reload the page
        </button>{' '}
        to continue.
      </p>
    );
  }
  if (status === 'error') {
    return (
      <p className={NOTICE}>
        Couldn’t load more.{' '}
        <button
          className="underline hover:text-white"
          onClick={onRetry}
          type="button"
        >
          Try again
        </button>
      </p>
    );
  }
  return null;
}

/**
 * Under an infinite list: an expired session or a failed page, with a way
 * out. The status region is always there (empty, no box, while the list
 * loads fine): a screen reader announces only what changes inside a live
 * region that was already in the page (WCAG 4.1.3).
 */
export default function PaginationNotice(
  props: Readonly<{ onRetry: () => unknown; status: PaginationStatus }>,
) {
  return (
    <div role="status">
      <Notice {...props} />
    </div>
  );
}
