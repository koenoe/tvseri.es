// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { MotionGlobalConfig } from 'motion/react';
import { toast } from 'sonner';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { showToast } from './showToast';
import Toaster from './Toaster';

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true;
});

afterAll(() => {
  MotionGlobalConfig.skipAnimations = false;
});

afterEach(() => {
  act(() => {
    toast.dismiss();
  });
});

describe('Toaster', () => {
  // A scroll lock takes a classic scroll bar away and the viewport grows by
  // its width; scrollLock.ts writes that width to `--scroll-lock-gap`
  it('keeps the toast where it was while a scroll lock holds the page', async () => {
    render(<Toaster />);
    act(() => {
      showToast({ title: 'Marked S03E06' });
    });

    const list = await new Promise<HTMLElement>((resolve) => {
      const find = () => {
        const node = document.querySelector<HTMLElement>(
          '[data-sonner-toaster]',
        );
        if (node) {
          resolve(node);
        } else {
          requestAnimationFrame(find);
        }
      };
      find();
    });
    expect(list.style.getPropertyValue('--offset-right')).toContain(
      'var(--scroll-lock-gap, 0px)',
    );
  });
});
