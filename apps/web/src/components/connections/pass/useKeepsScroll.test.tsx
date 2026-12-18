// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { type ReactNode, useLayoutEffect } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import type { AppBrand } from '@/lib/connections/services';
import useKeepsScroll from './useKeepsScroll';

const scrolledTo = (y: number) =>
  Object.defineProperty(window, 'scrollY', { configurable: true, value: y });

function Passes({
  drawing,
  opened,
  openId,
}: Readonly<{
  drawing: object;
  opened: AppBrand | null;
  openId: AppBrand | null;
}>) {
  useKeepsScroll(drawing, { opened, openId });
  return null;
}

/** Next's own layout effect, above the page: it scrolls a page it takes for another */
function Next({
  children,
  drawing,
}: Readonly<{ children: ReactNode; drawing: object }>) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: each drawing scrolls
  useLayoutEffect(() => {
    scrolledTo(0);
  }, [drawing]);
  return children;
}

const page = (
  openId: AppBrand | null,
  drawing: object,
  opened: AppBrand | null = null,
) => (
  <Next drawing={drawing}>
    <Passes drawing={drawing} opened={opened} openId={openId} />
  </Next>
);

const at = (search: string) =>
  window.history.replaceState(null, '', `/settings/connected-apps${search}`);

describe('useKeepsScroll', () => {
  beforeEach(() => {
    at('');
    vi.stubGlobal(
      'scrollTo',
      vi.fn(({ top }: ScrollToOptions) => scrolledTo(top ?? 0)),
    );
  });

  test('an action in a pass opened by a press leaves the page where it was', () => {
    const { rerender } = render(page(null, {}));
    at('?app=plex');
    scrolledTo(356);
    act(() => rerender(page('plex', {})));
    expect(window.scrollY).toBe(356);
  });

  test('so does the next one once it is closed', () => {
    const { rerender } = render(page(null, {}));
    at('?app=plex');
    act(() => rerender(page('plex', {})));
    at('');
    scrolledTo(120);
    act(() => rerender(page(null, {})));
    expect(window.scrollY).toBe(120);
  });

  test('a link to the page goes to its top, as anywhere', () => {
    const { rerender } = render(page(null, {}));
    scrolledTo(356);
    act(() => rerender(page(null, {})));
    expect(window.scrollY).toBe(0);
  });

  test('a link to a pass that is not open yet is the flight’s to scroll', () => {
    const { rerender } = render(page('plex', {}, 'plex'));
    at('?app=netflix');
    scrolledTo(356);
    act(() => rerender(page('plex', {})));
    expect(window.scrollY).toBe(0);
  });
});
