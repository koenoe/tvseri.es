// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import useCloseSlide from './useCloseSlide';

afterEach(cleanup);

const controls: { closing?: () => void } = {};

/** A block over a grid's lane, and the row under them both */
function Page({ open }: Readonly<{ open: boolean }>) {
  const { box, closing } = useCloseSlide(open);
  controls.closing = closing;
  return (
    <div>
      {open ? <div data-testid="block" ref={box} /> : null}
      <div data-testid="lane" />
      <div data-testid="row" />
    </div>
  );
}

describe('useCloseSlide', () => {
  it('slides each block up by its own shift: a taller neighbour keeps the row under it down', () => {
    const { getByTestId, rerender } = render(<Page open />);
    const animate = vi.fn(() => ({ cancel: vi.fn() }) as unknown as Animation);
    const place = (id: string, top: number) => {
      const el = getByTestId(id);
      el.animate = animate;
      el.getBoundingClientRect = () =>
        ({ bottom: top + 116, left: 0, right: 440, top }) as DOMRect;
    };
    place('block', 200);
    place('lane', 340);
    place('row', 700);
    act(() => controls.closing?.());
    place('lane', 200);
    place('row', 650);
    rerender(<Page open={false} />);
    expect(animate.mock.calls.map(([frames]: unknown[]) => frames)).toEqual([
      [{ transform: 'translateY(140px)' }, { transform: 'none' }],
      [{ transform: 'translateY(50px)' }, { transform: 'none' }],
    ]);
  });
});
