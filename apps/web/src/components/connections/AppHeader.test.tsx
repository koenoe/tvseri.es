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
  // A pill comes and goes with the state (only Connected and Unavailable
  // have one): it never takes a row of its own, so a card that streams in
  // with one is as tall as its placeholder without
  it('keeps the pill in the header’s row from md, beside the toggle on a phone', () => {
    render(
      <AppHeader
        name="Netflix"
        pills={<span>Connected</span>}
        status={<span>Not available yet</span>}
        tile={<span />}
      >
        <button type="button">Open Netflix</button>
      </AppHeader>,
    );
    const pills = screen.getByText('Connected').parentElement as HTMLElement;
    const row = pills.parentElement as HTMLElement;
    expect(row.className).toContain('md:flex');
    expect(pills.className).toContain('items-center');
    expect(pills.className).not.toContain('max-xl:');
    // on a phone, in the toggle's row (which is there anyway)
    expect(pills.className).toContain('max-md:row-start-2');
    const words = screen.getByText('Not available yet')
      .parentElement as HTMLElement;
    expect(words.className).toContain('max-md:col-span-2');
    // on a phone the toggle joins the pills' row, not the status's
    expect(APP_TOGGLE_CLASS).toContain('max-md:row-start-2');
  });
});
