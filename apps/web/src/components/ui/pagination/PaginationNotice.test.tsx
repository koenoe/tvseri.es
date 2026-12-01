// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import PaginationNotice from './PaginationNotice';

const retry = () => undefined;

afterEach(cleanup);

/**
 * A live region announces only what changes inside it after it is in the
 * page: the status region must already be there, empty, while the list
 * loads fine (WCAG 4.1.3).
 */
describe('PaginationNotice', () => {
  it('a failed page is announced in the status region that was already there', () => {
    const { rerender } = render(
      <PaginationNotice onRetry={retry} status="idle" />,
    );
    const region = screen.getByRole('status');
    expect(region.textContent).toBe('');

    rerender(<PaginationNotice onRetry={retry} status="error" />);

    expect(screen.getByRole('status')).toBe(region);
    expect(region.textContent).toContain('Couldn’t load more.');
  });

  it('an expired session is announced in it too', () => {
    const { rerender } = render(
      <PaginationNotice onRetry={retry} status="loading" />,
    );
    const region = screen.getByRole('status');

    rerender(<PaginationNotice onRetry={retry} status="unauthorized" />);

    expect(screen.getByRole('status')).toBe(region);
    expect(region.textContent).toContain('Your session has expired.');
  });
});
