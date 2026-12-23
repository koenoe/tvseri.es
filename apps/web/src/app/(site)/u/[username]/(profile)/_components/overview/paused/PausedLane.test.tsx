// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { refresh, showToast, updateSeriesPrefs } = vi.hoisted(() => ({
  refresh: vi.fn(),
  showToast: vi.fn(),
  updateSeriesPrefs: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/u/nina',
  useRouter: () => ({ prefetch: () => {}, refresh }),
}));
vi.mock('@/lib/marking/actions', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  updateSeriesPrefs,
}));
vi.mock('@/components/ui/toast/showToast', () => ({ showToast }));

import { forgetViewer } from '@/components/menu/displayCookie';
import MotionProvider from '@/components/motion/MotionProvider';
import MarkingProvider from '@/lib/marking/MarkingProvider';
import { setCookie } from '@/test/setCookie';

import PausedLane from './PausedLane';
import type { PausedRowView } from './PausedRow';

const row = (seriesId: number, title: string): PausedRowView => ({
  code: 'S02E03',
  lastWatched: 'Last watched Aug 2',
  lastWatchedAt: 1000,
  posterImage: '',
  seriesId,
  slug: title.toLowerCase(),
  title,
});

beforeEach(() => {
  forgetViewer();
  setCookie('__tvseries_user=nina; Path=/');
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  setCookie('__tvseries_user=; Path=/; Max-Age=0');
});

function setup() {
  render(
    <MarkingProvider>
      <MotionProvider>
        <PausedLane
          empty={{
            sub: 'No series in progress has gone 3 months without a watch.',
            title: 'Nothing paused',
          }}
          id="paused"
          rows={[row(1, 'Andor'), row(2, 'Severance')]}
        />
      </MotionProvider>
    </MarkingProvider>,
  );
  return screen.getByRole('region', { name: 'Paused' });
}

/** The number the count pill reads out (the drawn digits roll beside it) */
const SAID = { selector: '.sr-only' };

/** A real click's position and count (the press gate reads them) */
const CLICK = { clientX: 10, clientY: 10, detail: 1 };

describe('PausedLane: Snooze or Stop watching', () => {
  it('offers Snooze, back in 3 months, and Stop watching per series; no Keep', () => {
    const lane = setup();
    const snooze = within(lane).getByRole('button', { name: 'Snooze Andor' });
    expect(snooze.textContent).toBe('Snooze');
    expect(snooze.getAttribute('aria-describedby')).toBeTruthy();
    const note = lane.querySelector(
      `#${CSS.escape(snooze.getAttribute('aria-describedby') ?? '')}`,
    );
    expect(note?.textContent).toBe('Back in 3 months');
    expect(
      within(lane).getByRole('button', { name: 'Stop watching Andor' })
        .textContent,
    ).toBe('Stop watching');
    expect(within(lane).queryByRole('button', { name: /^Keep/ })).toBeNull();
  });

  it('a snoozed row leaves the lane at once, and the page reads the rest again', async () => {
    updateSeriesPrefs.mockResolvedValue({ data: {}, ok: true });
    const lane = setup();
    expect(within(lane).getByText('2', SAID)).toBeTruthy();
    fireEvent.click(
      within(lane).getByRole('button', { name: 'Snooze Andor' }),
      CLICK,
    );
    expect(within(lane).getByText('1', SAID)).toBeTruthy();
    await vi.waitFor(() =>
      expect(updateSeriesPrefs).toHaveBeenCalledWith(1, { paused: 'snooze' }),
    );
    await vi.waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it('the snooze’s toast says when it is back, and its Undo brings the row back', async () => {
    updateSeriesPrefs.mockResolvedValue({
      data: { paused: 'snooze', snoozedUntil: Date.UTC(2027, 2, 4) },
      ok: true,
    });
    const lane = setup();
    fireEvent.click(
      within(lane).getByRole('button', { name: 'Snooze Andor' }),
      CLICK,
    );
    await vi.waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Snoozed Andor · back Mar 4' }),
      ),
    );
    expect(within(lane).getByText('1', SAID)).toBeTruthy();
    act(() => showToast.mock.lastCall?.[0].action.onClick());
    // the row is back on the click, not after the write
    expect(within(lane).getByText('2', SAID)).toBeTruthy();
    await vi.waitFor(() =>
      expect(updateSeriesPrefs).toHaveBeenLastCalledWith(1, { paused: null }),
    );
  });

  it('Undo refreshes the page only once the undoing write has landed', async () => {
    updateSeriesPrefs.mockResolvedValueOnce({
      data: { paused: 'snooze', snoozedUntil: Date.UTC(2027, 2, 4) },
      ok: true,
    });
    const lane = setup();
    fireEvent.click(
      within(lane).getByRole('button', { name: 'Snooze Andor' }),
      CLICK,
    );
    await vi.waitFor(() => expect(showToast).toHaveBeenCalled());
    refresh.mockClear();
    let land: () => void = () => {};
    updateSeriesPrefs.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          land = () => resolve({ data: { paused: null }, ok: true });
        }),
    );
    act(() => showToast.mock.lastCall?.[0].action.onClick());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(refresh).not.toHaveBeenCalled();
    land();
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  });

  it('an Undo the API refuses sends the row away again', async () => {
    updateSeriesPrefs.mockResolvedValueOnce({
      data: { paused: 'snooze', snoozedUntil: Date.UTC(2027, 2, 4) },
      ok: true,
    });
    const lane = setup();
    fireEvent.click(
      within(lane).getByRole('button', { name: 'Snooze Andor' }),
      CLICK,
    );
    await vi.waitFor(() => expect(showToast).toHaveBeenCalled());
    refresh.mockClear();
    updateSeriesPrefs.mockResolvedValueOnce({ error: 'failed', ok: false });
    act(() => showToast.mock.lastCall?.[0].action.onClick());
    expect(within(lane).getByText('2', SAID)).toBeTruthy();
    await vi.waitFor(() =>
      expect(within(lane).getByText('1', SAID)).toBeTruthy(),
    );
    expect(refresh).not.toHaveBeenCalled();
  });

  it('a snooze the API refuses brings the row back', async () => {
    updateSeriesPrefs.mockResolvedValue({ error: 'failed', ok: false });
    const lane = setup();
    fireEvent.click(
      within(lane).getByRole('button', { name: 'Snooze Andor' }),
      CLICK,
    );
    await vi.waitFor(() =>
      expect(within(lane).getByText('2', SAID)).toBeTruthy(),
    );
    expect(refresh).not.toHaveBeenCalled();
  });
});
