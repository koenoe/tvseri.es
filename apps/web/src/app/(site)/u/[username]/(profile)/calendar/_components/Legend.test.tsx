// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import Legend from './Legend';

afterEach(cleanup);

describe('Legend', () => {
  it('names the held grey: the glyph on desktop, the hollow ring on a phone', () => {
    const { container } = render(<Legend held />);
    const desktop = screen.getByText('Grey · waiting for the full season');
    // a phone's line has room for one word beside Premiere and Finale (a
    // second line would grow the month past its placeholder); screen
    // readers hear all of it
    const phone = screen.getByText('Waiting', { exact: true });
    expect(phone.textContent).toBe('Waiting for the full season');
    expect(phone.querySelector('.sr-only')?.textContent).toBe(
      ' for the full season',
    );
    expect(desktop.closest('.max-md\\:hidden')).not.toBeNull();
    expect(phone.closest('.md\\:hidden')).not.toBeNull();
    // the glyph is the desktop item's only icon
    expect(container.querySelectorAll('svg')).toHaveLength(1);
    expect(desktop.closest('span')?.querySelector('svg')).not.toBeNull();
  });

  it('has no held item in a month without held episodes', () => {
    render(<Legend />);
    expect(screen.queryByText(/waiting for the full season/i)).toBeNull();
  });
});
