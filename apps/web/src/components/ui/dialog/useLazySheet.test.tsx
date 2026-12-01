// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createLoader } from '@/lib/lazy/createLoader';

import useLazySheet from './useLazySheet';

describe('useLazySheet', () => {
  it('has no sheet until it is shown, then its loaded code, open', async () => {
    const loader = createLoader(async () => 'the sheet');
    const { result } = renderHook(() => useLazySheet(loader));
    expect(result.current.Sheet).toBeNull();
    expect(result.current.open).toBe(false);
    act(() => result.current.show());
    await waitFor(() => expect(result.current.Sheet).toBe('the sheet'));
    expect(result.current.open).toBe(true);
  });
});
