// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { setCookie } from '@/test/setCookie';

let pathname = '/136315/the-bear';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));

import RouteHints from './RouteHints';

const root = document.documentElement;

afterEach(() => {
  root.removeAttribute('data-show-prompt');
  setCookie('__tvseries_user=; path=/; max-age=0');
  pathname = '/136315/the-bear';
});

describe('RouteHints', () => {
  it("leaves the document's own hints alone on mount: the pre-paint script set them, and storage or cookies may have changed since (the welcome cookie taken by the toast)", () => {
    setCookie('__tvseries_user=kit; path=/');
    // what the script drew for a new account: the prompt shown
    render(<RouteHints />);
    expect(root.hasAttribute('data-show-prompt')).toBe(false);
  });

  it('applies the hints on a client navigation', () => {
    setCookie('__tvseries_user=kit; path=/');
    const { rerender } = render(<RouteHints />);
    pathname = '/900004/harbour-lights';
    rerender(<RouteHints />);
    // no library hint on this browser for kit: hidden for the page view
    expect(root.getAttribute('data-show-prompt')).toBe('unknown');
  });

  it('sets the welcome’s step on a client navigation there', () => {
    const { rerender } = render(<RouteHints />);
    window.history.replaceState(null, '', '/welcome?step=watched');
    pathname = '/welcome';
    rerender(<RouteHints />);
    expect(root.getAttribute('data-welcome-step')).toBe('watched');
    root.removeAttribute('data-welcome-step');
    window.history.replaceState(null, '', '/');
  });
});
