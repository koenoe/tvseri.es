// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { serviceRestingCount } from '../_components/viewportFit';
import { useViewportFit } from './useViewportFit';

const resizeTo = (width: number, height: number) =>
  act(() => {
    Object.assign(window, { innerHeight: height, innerWidth: width });
    window.dispatchEvent(new Event('resize'));
  });

describe('useViewportFit', () => {
  it('renders again only when a resize changes the count', () => {
    let renders = 0;
    function Probe() {
      renders += 1;
      const count = useViewportFit(serviceRestingCount);
      return <output>{count}</output>;
    }
    resizeTo(1280, 800);
    render(<Probe />);
    expect(screen.getByRole('status').textContent).toBe('14');
    const before = renders;

    // still two rows of seven
    resizeTo(1300, 820);
    resizeTo(1320, 860);
    expect(renders).toBe(before);

    // a third row fits
    resizeTo(1320, 960);
    expect(screen.getByRole('status').textContent).toBe('21');
    expect(renders).toBe(before + 1);
  });
});
