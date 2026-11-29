// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useCalendarUrl } from './calendarUrl';

const { url } = vi.hoisted(() => ({
  url: { pathname: '', query: new URLSearchParams() },
}));

vi.mock('next/navigation', () => ({
  usePathname: () => url.pathname,
  useSearchParams: () => url.query,
}));

const go = (pathname: string, query: string) => {
  url.pathname = pathname;
  url.query = new URLSearchParams(query);
};

const TODAY = '2026-11-29';
const CALENDAR = '/u/juno/calendar';

describe('useCalendarUrl', () => {
  it('reads the month and the open day while the calendar is the page shown', () => {
    go(CALENDAR, 'month=2026-12&day=2026-12-04');
    const { rerender, result } = renderHook(() =>
      useCalendarUrl(TODAY, CALENDAR),
    );
    expect(result.current).toEqual({ day: '2026-12-04', month: '2026-12' });
    go(CALENDAR, '');
    rerender();
    expect(result.current).toEqual({ day: null, month: '2026-11' });
  });

  it('keeps its month while the router shows another page (hidden in the back/forward cache)', () => {
    go(CALENDAR, 'month=2026-12&day=2026-12-04');
    const { rerender, result } = renderHook(() =>
      useCalendarUrl(TODAY, CALENDAR),
    );
    go('/1396/breaking-bad', 'season=3');
    rerender();
    expect(result.current).toEqual({ day: '2026-12-04', month: '2026-12' });
    // another member's calendar is another page too
    go('/u/rae/calendar', 'month=2027-02');
    rerender();
    expect(result.current.month).toBe('2026-12');
  });
});
