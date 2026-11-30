// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import AppHeader from './AppHeader';
import { APP_TOGGLE_CLASS } from './layout';

/**
 * Beside the nav at tablet width the status ("Not available yet") was
 * squeezed into a word-wide column under the pills, and on a phone it broke
 * into "Not / available yet" beside the toggle.
 */
describe('a card’s header row', () => {
  it('gives the pills their own row below xl, and the name and status the full width on a phone', () => {
    render(
      <AppHeader
        name="Netflix"
        pills={<span>Available</span>}
        status={<span>Not available yet</span>}
        tile={<span />}
      >
        <button type="button">Open Netflix</button>
      </AppHeader>,
    );
    const pills = screen.getByText('Available').parentElement as HTMLElement;
    expect(pills.className).toContain('max-xl:row-start-2');
    expect(pills.className).toContain('max-xl:col-span-full');
    const words = screen.getByText('Not available yet')
      .parentElement as HTMLElement;
    expect(words.className).toContain('max-md:col-span-2');
    // on a phone the toggle joins the pills' row, not the status's
    expect(APP_TOGGLE_CLASS).toContain('max-md:row-start-2');
  });
});
