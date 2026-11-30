// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import type { HelpTab } from '../_lib/importState';
import HelpCard from './HelpCard';

function Harness() {
  const [tab, setTab] = useState<HelpTab>('netflix');
  return <HelpCard onTab={setTab} tab={tab} />;
}

describe('HelpCard', () => {
  it('is a set of tabs, each with its own panel', async () => {
    render(<Harness />);
    const netflix = screen.getByRole('tab', { name: 'Netflix' });
    expect(netflix.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel').textContent).toContain(
      'Viewing activity',
    );

    await userEvent.click(screen.getByRole('tab', { name: 'Prime Video' }));
    expect(screen.getByRole('tabpanel').textContent).toContain(
      'Request your data',
    );
  });

  it('moves with the arrow keys, wrapping, and keeps one tab in the tab order', async () => {
    render(<Harness />);
    screen.getByRole('tab', { name: 'Netflix' }).focus();
    await userEvent.keyboard('{ArrowLeft}');
    const other = screen.getByRole('tab', { name: 'Other CSV' });
    expect(other.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(other);
    expect(
      screen.getAllByRole('tab').filter((tab) => tab.tabIndex === 0),
    ).toEqual([other]);
    await userEvent.keyboard('{Home}');
    expect(
      screen
        .getByRole('tab', { name: 'Netflix' })
        .getAttribute('aria-selected'),
    ).toBe('true');
  });

  // At 360 the “Prime / Video” tab broke onto two lines and hung out of the control
  it('spans the card on a phone and keeps every label on one line', () => {
    render(<Harness />);
    expect(
      screen.getByRole('tablist', { name: 'Where to get your file' }).className,
    ).toContain('max-md:self-stretch');
    for (const tab of screen.getAllByRole('tab')) {
      expect(tab.className).toContain('whitespace-nowrap');
      expect(tab.className).toContain('max-md:flex-auto');
    }
  });
});
