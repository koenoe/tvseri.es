// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import type { DiaryMonth } from '@/lib/profile/diary';
import { monthKeyArb } from '@/lib/profile/diary.arbitraries';

import { getActiveMonth, setActiveMonth } from './activeMonth';
import useActiveMonthTracker from './useActiveMonthTracker';

/**
 * Past bug 688302163, its second half: the active month went on into a
 * later History visit. Whatever month a visit ends on, the next one starts
 * at its own diary's first month.
 */

fc.configureGlobal({ numRuns: 40, seed: 20261130 });

const monthsArb = fc
  .uniqueArray(monthKeyArb, { maxLength: 5, minLength: 1 })
  .map((keys) => [...keys].sort().reverse());
const asMonths = (keys: ReadonlyArray<string>) =>
  keys.map((key) => ({ days: [], key, line: '', title: key }) as DiaryMonth);

describe('useActiveMonthTracker: a visit’s month leaves with it', () => {
  it('cleared when the diary goes; the next visit opens at its own first month', () => {
    fc.assert(
      fc.property(monthsArb, fc.nat(), monthsArb, (first, scrolled, next) => {
        const listRef = { current: null };
        const visit = renderHook(() =>
          useActiveMonthTracker(listRef, asMonths(first)),
        );
        expect(getActiveMonth()).toBe(first[0]);
        // the reader scrolled on to another month
        setActiveMonth(first[scrolled % first.length] ?? null);
        visit.unmount();
        expect(getActiveMonth()).toBeNull();

        const again = renderHook(() =>
          useActiveMonthTracker(listRef, asMonths(next)),
        );
        expect(getActiveMonth()).toBe(next[0]);
        again.unmount();
      }),
    );
  });
});
