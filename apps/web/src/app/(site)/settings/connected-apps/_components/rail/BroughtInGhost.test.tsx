// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/profile/pages', () => ({ loadHistoryPage: vi.fn() }));

const { BROUGHT_IN_PAGE } = await import('@/lib/connections/broughtInFeed');
const { default: BroughtInGhost } = await import('./BroughtInGhost');

afterEach(cleanup);

it('holds a whole page of rows in one column, three beside the passes', () => {
  const { container } = render(<BroughtInGhost />);
  const rows = [...container.querySelectorAll('.grid')];
  expect(rows).toHaveLength(BROUGHT_IN_PAGE);
  const beside = rows.filter((row) => !row.classList.contains('xl:hidden'));
  expect(beside).toHaveLength(3);
});
