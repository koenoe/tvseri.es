import { type ReactNode, Suspense } from 'react';

/**
 * A part of a page that streams in on its own: its Suspense hole with the
 * page's `fallback`, wrapped in the error boundary the page picked for it
 * (`guard`). It only composes: what loads, the placeholder and the failure's
 * look stay the page's.
 *
 * `name` marks the placeholder and the content each with a plain block
 * (`data-placeholder` / `data-slot`, adding no box of their own) for the
 * parity specs, which measure one against the other; `className` is then
 * the content's own layout.
 *
 * @example
 * <StreamedSlot
 *   fallback={<WeekendSkeleton />}
 *   guard={(slot) => <RowErrorBoundary id="weekend" title="Weekend">{slot}</RowErrorBoundary>}
 * >
 *   <Weekend />
 * </StreamedSlot>
 */
export default function StreamedSlot({
  children,
  className,
  fallback,
  guard,
  name,
  settled = false,
}: Readonly<{
  children: ReactNode;
  className?: string;
  fallback: ReactNode;
  /**
   * Given the (marked) placeholder so a failure can keep its size. None: a
   * failure goes to the nearest boundary above.
   */
  guard?: (slot: ReactNode, placeholder: ReactNode) => ReactNode;
  name?: string;
  /**
   * The parent waited for this part's reads already, so it draws with the
   * parent: a placeholder could only flash, and move what is under it
   */
  settled?: boolean;
}>) {
  const placeholder =
    name === undefined ? (
      fallback
    ) : (
      <div data-placeholder={name}>{fallback}</div>
    );
  const content =
    name === undefined ? (
      children
    ) : (
      <div className={className} data-slot={name}>
        {children}
      </div>
    );
  const slot = settled ? (
    content
  ) : (
    <Suspense fallback={placeholder}>{content}</Suspense>
  );
  return guard ? guard(slot, placeholder) : slot;
}
