// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { MotionGlobalConfig } from 'motion/react';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { showToast } from './showToast';
import Toaster from './Toaster';

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true;
});

afterAll(() => {
  MotionGlobalConfig.skipAnimations = false;
});

// sonner is its own chunk (sonner.ts): a toast can be fired before it has
// loaded and before the Toaster is on the page (a mark right after
// hydration, the welcome toast).
describe('a toast before sonner has loaded', () => {
  it('shows once sonner and the Toaster are in', async () => {
    act(() => {
      showToast({ title: 'Marked S01E01 · Just now' });
    });
    render(<Toaster />);

    expect(await screen.findByText('Marked S01E01 · Just now')).toBeTruthy();
  });
});
