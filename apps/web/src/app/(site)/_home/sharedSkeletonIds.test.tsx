// @vitest-environment jsdom

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { NewThisWeekSkeleton } from './new-this-week/NewThisWeekRow';
import { PremieresSkeleton } from './premieres/PremieresRow';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ prefetch: () => {} }),
}));

// Signed in, Home loads both copies of a shared row (one hidden), so its
// placeholder is on the page twice: a fixed heading id would repeat
describe.each([
  ['Premieres', PremieresSkeleton],
  ['New this week', NewThisWeekSkeleton],
])('%s placeholder', (_name, Skeleton) => {
  it('gives each copy its own heading id, which labels its row', () => {
    render(
      <>
        <Skeleton />
        <Skeleton />
      </>,
    );
    const headings = screen.getAllByRole('heading');
    const ids = headings.map((heading) => heading.id);
    expect(ids.every(Boolean)).toBe(true);
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) {
      expect(
        document.querySelectorAll(`[aria-labelledby="${id}"]`),
      ).toHaveLength(1);
    }
  });
});
