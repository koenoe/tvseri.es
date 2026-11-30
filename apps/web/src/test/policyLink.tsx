import { fireEvent, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, type Mock } from 'vitest';

/**
 * Next's Link without the router, for `vi.mock('next/link', () =>
 * import('@/test/policyLink'))`: the anchor, and its prefetch policy as
 * `data-prefetch` (`undefined`: the viewport default; `false`: never in the
 * viewport)
 */
export default function PolicyLink({
  children,
  prefetch: policy,
  ...rest
}: Readonly<{ children?: ReactNode; prefetch?: unknown }>) {
  return (
    <a data-prefetch={String(policy)} {...rest}>
      {children}
    </a>
  );
}

/**
 * Every rendered link to a person page prefetches on intent only: never in
 * the viewport, and nothing asked until a hover. `prefetch` is the mocked
 * router's.
 */
export function expectPersonLinksOnIntent(prefetch: Mock) {
  const links = screen
    .getAllByRole('link')
    .filter((link) => link.getAttribute('href')?.startsWith('/person/'));
  expect(links.length).toBeGreaterThan(0);
  for (const link of links) {
    expect(link.dataset.prefetch, link.getAttribute('href') ?? '').toBe(
      'false',
    );
  }
  expect(prefetch).not.toHaveBeenCalled();
  const [first] = links;
  if (first) {
    fireEvent.mouseEnter(first);
  }
  expect(prefetch).toHaveBeenCalledWith(first?.getAttribute('href'));
}
