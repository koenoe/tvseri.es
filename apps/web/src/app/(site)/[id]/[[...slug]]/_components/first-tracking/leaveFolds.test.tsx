// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import useLeaveFolds from './leaveFolds';

type Decision = 'unknown' | 'ask' | 'hide';

const hook = (decision: Decision, answered = false) =>
  renderHook(({ d, a }: { d: Decision; a: boolean }) => useLeaveFolds(d, a), {
    initialProps: { a: answered, d: decision },
  });

describe('useLeaveFolds', () => {
  it('the page load’s own decision to hide never folds: it just goes', () => {
    const { rerender, result } = hook('unknown');
    rerender({ a: false, d: 'hide' });
    expect(result.current).toBe(false);
  });

  it('a mark after the viewer was asked folds it away', () => {
    const { rerender, result } = hook('unknown');
    rerender({ a: false, d: 'ask' });
    rerender({ a: false, d: 'hide' });
    expect(result.current).toBe(true);
  });

  it('an answer pressed folds it, even before the viewer’s state is in', () => {
    const { rerender, result } = hook('unknown');
    rerender({ a: true, d: 'unknown' });
    expect(result.current).toBe(true);
  });
});
