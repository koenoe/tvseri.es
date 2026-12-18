// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ServiceProvider } from '@/components/connections/ServiceContext';
import ServiceNotThisShow from './ServiceNotThisShow';

const { forgetNotThisShow, showToast } = vi.hoisted(() => ({
  forgetNotThisShow: vi.fn(),
  showToast: vi.fn(),
}));
vi.mock('@/lib/marking/notThisShowActions', () => ({ forgetNotThisShow }));
vi.mock('@/components/ui/toast/showToast', () => ({ showToast }));

afterEach(cleanup);

const TASK = {
  at: Date.UTC(2026, 10, 29),
  seriesId: 250307,
  serviceTitle: 'Task',
  show: 'Task (2025)',
  title: 'task',
};
const GHOSTS = {
  at: Date.UTC(2026, 10, 21),
  seriesId: 95396,
  serviceTitle: 'Ghosts',
  show: 'Ghosts (2021)',
  title: 'ghosts',
};

const draw = (items: ReadonlyArray<typeof TASK>) => {
  const drawn = render(
    <ServiceProvider service="netflix">
      <ServiceNotThisShow items={items} />
    </ServiceProvider>,
  );
  const row = screen.queryByRole('button', { name: /^Wrong series/ });
  if (row) {
    fireEvent.click(row);
  }
  return drawn;
};

describe('Not this show under a service (HS States 4, step 6)', () => {
  it('lists each remembered title with the show it isn’t, once opened', () => {
    draw([TASK, GHOSTS]);
    expect(
      screen.getByText(
        'Netflix titles that later syncs won’t match to these series.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('“Task” isn’t Task (2025)')).toBeTruthy();
    expect(screen.getByText('“Ghosts” isn’t Ghosts (2021)')).toBeTruthy();
  });

  it('is nothing at all when nothing is remembered', () => {
    const { container } = draw([]);
    expect(container.textContent).toBe('');
  });

  it('Forget removes the row and forgets it on the server', async () => {
    forgetNotThisShow.mockResolvedValue({ data: undefined, ok: true });
    draw([TASK, GHOSTS]);
    fireEvent.click(
      screen.getByRole('button', { name: 'Forget “Task” isn’t Task (2025)' }),
    );
    expect(screen.queryByText('“Task” isn’t Task (2025)')).toBeNull();
    expect(forgetNotThisShow).toHaveBeenCalledWith({
      seriesId: 250307,
      service: 'netflix',
      title: 'task',
    });
    await waitFor(() =>
      expect(screen.getByText('“Ghosts” isn’t Ghosts (2021)')).toBeTruthy(),
    );
  });

  it('a Forget that fails puts the row back and says so', async () => {
    forgetNotThisShow.mockResolvedValue({ error: 'failed', ok: false });
    draw([TASK]);
    fireEvent.click(screen.getByRole('button', { name: /Forget/ }));
    await waitFor(() =>
      expect(screen.getByText('“Task” isn’t Task (2025)')).toBeTruthy(),
    );
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'error' }),
    );
  });
});
