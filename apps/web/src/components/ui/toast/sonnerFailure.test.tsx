// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { showToast } from './showToast';
import { useToastShowing } from './toastShowing';

// sonner's chunk fails to load (a flaky connection, an old chunk after a
// deploy): the toast can't show, so nothing may wait for it to go
vi.mock('sonner', () => {
  throw new Error('chunk failed');
});

describe('a toast whose sonner chunk fails to load', () => {
  it('is not left counted as showing', async () => {
    const { result } = renderHook(() => useToastShowing());
    act(() => {
      showToast({ title: 'Marked S01E01 · Just now' });
    });
    expect(result.current).toBe(true);

    await waitFor(() => expect(result.current).toBe(false));
  });
});
