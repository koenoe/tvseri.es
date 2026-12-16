// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import InProgressLane from './InProgressLane';

// TileLink prefetches on intent
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ prefetch: () => {} }),
}));

afterEach(cleanup);

describe('Home’s In progress lane', () => {
  it('rolls its count as shows leave, reading the settled number to screen readers', () => {
    render(<InProgressLane count={12} items={[]} />);
    const lane = screen.getByRole('region', { name: /In progress/ });
    // read: the settled number, beside the drawn digits hidden from it
    expect(
      within(lane).getByText('12', {
        ignore: '[aria-hidden="true"], [aria-hidden="true"] *',
      }),
    ).toBeTruthy();
    // drawn: the rolling digits, out of the accessibility tree
    const drawn = [...lane.querySelectorAll('[aria-hidden="true"]')].map(
      (element) => element.textContent,
    );
    expect(drawn).toContain('12');
  });
});
