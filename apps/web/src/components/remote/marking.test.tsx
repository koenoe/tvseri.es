// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import MarkingProvider from '@/lib/marking/MarkingProvider';

import { useRemoteMarking } from './marking';

const commands = vi.hoisted(() => ({
  resume: vi.fn(() => Promise.resolve(true)),
  snooze: vi.fn(() => Promise.resolve(true)),
  stop: vi.fn(() => Promise.resolve(true)),
}));

vi.mock('@/lib/marking/useMarking', () => ({ default: () => commands }));

const wrapper = ({ children }: Readonly<{ children: ReactNode }>) => (
  <MarkingProvider>{children}</MarkingProvider>
);

describe('the Remote’s seam to the marking core', () => {
  it('S goes through the core’s one snooze (its toast and Undo), and Back to watching through resume', () => {
    const { result } = renderHook(() => useRemoteMarking(7), { wrapper });
    act(() => result.current.setSnoozed('The Bear', true));
    expect(commands.snooze).toHaveBeenCalledWith(7, 'The Bear');
    act(() => result.current.setSnoozed('The Bear', false));
    expect(commands.resume).toHaveBeenCalledWith(7);
    expect(commands.stop).not.toHaveBeenCalled();
  });
});
