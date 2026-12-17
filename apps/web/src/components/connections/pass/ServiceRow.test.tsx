// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ServiceProvider } from '../ServiceContext';
import ServiceRow from './ServiceRow';

const LIST = <section aria-label="Not this series">Dark</section>;

const renderRow = (props: Partial<ComponentProps<typeof ServiceRow>> = {}) => {
  const onConnect = vi.fn();
  render(
    <ServiceProvider service="netflix">
      <ServiceRow
        connectLabel="Connect Netflix"
        extension="present"
        name="Netflix"
        onConnect={onConnect}
        pairing={false}
        service="netflix"
        {...props}
      />
    </ServiceProvider>,
  );
  return onConnect;
};

describe('ServiceRow', () => {
  it('connects on a press, with nothing remembered', () => {
    const onConnect = renderRow();
    const row = screen.getByRole('button', { name: /Netflix/ });
    expect(row.getAttribute('aria-expanded')).toBeNull();
    fireEvent.click(row);
    expect(onConnect).toHaveBeenCalledOnce();
  });

  it('opens its Not this series list and Connect, with titles remembered', () => {
    const onConnect = renderRow({ notThisShow: LIST });
    const row = screen.getByRole('button', { name: /Netflix/ });
    expect(row.getAttribute('aria-expanded')).toBe('false');
    expect(
      screen.queryByRole('region', { name: 'Not this series' }),
    ).toBeNull();
    fireEvent.click(row);
    expect(onConnect).not.toHaveBeenCalled();
    expect(row.getAttribute('aria-expanded')).toBe('true');
    const panel = document.getElementById(
      row.getAttribute('aria-controls') ?? '',
    );
    expect(panel?.textContent).toContain('Dark');
    fireEvent.click(screen.getByRole('button', { name: 'Connect Netflix' }));
    expect(onConnect).toHaveBeenCalledOnce();
  });

  it('still opens its list where this browser can’t connect', () => {
    renderRow({ extension: 'unsupported', notThisShow: LIST });
    const row = screen.getByRole('button', { name: /Netflix/ });
    fireEvent.click(row);
    expect(row.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Dark')).toBeTruthy();
  });
});
