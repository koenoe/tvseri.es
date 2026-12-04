// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { refresh, updateSeriesPrefs } = vi.hoisted(() => ({
  refresh: vi.fn(),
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

import MotionProvider from '@/components/motion/MotionProvider';
import MarkingProvider from '@/lib/marking/MarkingProvider';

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

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function setup() {
  render(
    <MarkingProvider>
      <MotionProvider>
        <PausedLane
          emptyLine="No series in progress has gone 3 months without a watch."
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
